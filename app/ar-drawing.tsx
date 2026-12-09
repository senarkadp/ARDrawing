import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  PixelRatio,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { CameraView } from '@/components/CameraView';
import { DrawingControls, ShowUIButton } from '@/components/DrawingControls';
import {
  GestureHandler,
  animateTo,
  readTransform,
  useOverlayTransform,
  zoomBy,
} from '@/components/GestureHandler';
import { GridOverlay, ImageOverlay, baseOverlaySize } from '@/components/ImageOverlay';
import { colors, radius } from '@/components/theme';
import { useARSession } from '@/hooks/useARSession';
import { useCamera } from '@/hooks/useCamera';
import { useSettings } from '@/hooks/useSettings';
import { PlaneAlignment } from '@/modules/ar';
import { composeFreeModeScreenshot } from '@/modules/imageProcessing';
import { displayImageFor } from '@/modules/projects';
import { PermissionDeniedError, saveScreenshot, writeTempImage } from '@/services/imageService';
import { getProject, markOpened, saveSession } from '@/services/projectService';
import {
  AnchoredTransform,
  DEFAULT_ANCHORED_TRANSFORM,
  DEFAULT_SESSION,
  DEFAULT_TRANSFORM,
  OverlayTransform,
  PositioningMode,
  Project,
  TracingSession,
} from '@/types';

const KEEP_AWAKE_TAG = 'tracear-drawing';

export default function ARDrawingScreen() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const { settings } = useSettings();

  const [project, setProject] = useState<Project | null>(null);
  const [session, setSession] = useState<TracingSession>(DEFAULT_SESSION);
  const [uiHidden, setUiHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [alignment, setAlignment] = useState<PlaneAlignment>('any');
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const camera = useCamera();
  const ar = useARSession();
  const values = useOverlayTransform(DEFAULT_TRANSFORM);

  // ---------- Load project ----------
  useEffect(() => {
    if (!projectId) return;
    let alive = true;
    (async () => {
      const p = await markOpened(projectId);
      const loaded = p ?? (await getProject(projectId));
      if (!alive || !loaded) return;
      setProject(loaded);
      const s = loaded.session;
      setSession(s);
      animateTo(values, s.transform);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  // Coming back from the editor: pick up the newly exported tracing image
  // (position, opacity and other session settings are kept).
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      if (!projectId) return;
      getProject(projectId).then((p) => {
        if (p) setProject(p);
      });
    }, [projectId]),
  );

  // ---------- Keep the screen awake while drawing ----------
  useEffect(() => {
    if (!settings.keepScreenAwake) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
    };
  }, [settings.keepScreenAwake]);

  // ---------- Persistence ----------
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persist = useCallback(
    (next: TracingSession, immediate = false) => {
      if (!projectId) return;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      const run = () => saveSession(projectId, next).catch(() => undefined);
      if (immediate) run();
      else saveTimer.current = setTimeout(run, 350);
    },
    [projectId],
  );

  const update = useCallback(
    (patch: Partial<TracingSession>, immediate = false) => {
      setSession((prev) => {
        const next = { ...prev, ...patch };
        persist(next, immediate);
        return next;
      });
    },
    [persist],
  );

  // Save the latest state when leaving the screen.
  useEffect(
    () => () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (projectId) {
        const s = { ...sessionRef.current, transform: readTransform(values) };
        saveSession(projectId, s).catch(() => undefined);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projectId],
  );

  const haptic = useCallback(() => {
    if (settings.hapticsEnabled) Haptics.selectionAsync().catch(() => undefined);
  }, [settings.hapticsEnabled]);

  const image = useMemo(() => (project ? displayImageFor(project) : null), [project]);
  const mode = session.mode;
  const anchoredReady = ar.availability === 'available';

  // ---------- Control handlers ----------
  const onGestureEnd = useCallback((t: OverlayTransform) => update({ transform: t }), [update]);

  const setMode = (m: PositioningMode) => {
    if (m === mode) return;
    haptic();
    update({ mode: m, transform: readTransform(values) }, true);
  };

  const toggleLock = () => {
    haptic();
    if (settings.hapticsEnabled) {
      Haptics.notificationAsync(
        session.locked ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);
    }
    update({ locked: !session.locked, transform: readTransform(values) }, true);
  };

  const zoom = (factor: number) => {
    if (session.locked) return;
    if (mode === 'free') {
      zoomBy(values, factor);
      setTimeout(() => update({ transform: readTransform(values) }), 200);
    } else {
      const w = Math.max(0.03, Math.min(3, session.anchored.widthMeters * factor));
      update({ anchored: { ...session.anchored, widthMeters: w } });
    }
  };

  const reset = () => {
    if (session.locked) return;
    haptic();
    if (mode === 'free') {
      animateTo(values, DEFAULT_TRANSFORM);
      update({ transform: DEFAULT_TRANSFORM }, true);
    } else {
      update({ anchored: DEFAULT_ANCHORED_TRANSFORM }, true);
      ar.reset();
    }
  };

  const onAnchoredTransform = useCallback(
    (e: { nativeEvent: AnchoredTransform }) => update({ anchored: e.nativeEvent }),
    [update],
  );

  const screenshot = async () => {
    if (busy || !image) return;
    setBusy(true);
    try {
      let uri: string | null = null;
      if (mode === 'anchored' && anchoredReady) {
        uri = await ar.snapshot();
      } else {
        const photo = await camera.takePicture();
        if (!photo) throw new Error('Camera is not ready yet.');
        const base = baseOverlaySize(image.width, image.height, screenW, screenH);
        const bytes = await composeFreeModeScreenshot({
          cameraUri: photo.uri,
          overlayUri: image.uri,
          screenW,
          screenH,
          baseW: base.width,
          baseH: base.height,
          transform: readTransform(values),
          opacity: session.opacity,
          mirrored: session.mirrored,
          pixelRatio: PixelRatio.get(),
        });
        uri = await writeTempImage(bytes, 'jpg');
      }
      if (!uri) throw new Error('Nothing to capture.');
      await saveScreenshot(uri, settings.saveScreenshotsToPhotos);
      if (settings.hapticsEnabled) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      }
      Alert.alert('Screenshot saved', settings.saveScreenshotsToPhotos ? 'Saved to your Photos.' : 'Saved in the app.');
    } catch (e) {
      if (e instanceof PermissionDeniedError) {
        Alert.alert('Photos access is off', 'Allow TraceAR to add photos in the Settings app.');
      } else {
        Alert.alert('Screenshot failed', e instanceof Error ? e.message : String(e));
      }
    } finally {
      setBusy(false);
    }
  };

  if (!project || !image) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  // ---------- Anchored-mode extras ----------
  const anchoredExtra =
    mode === 'anchored' && anchoredReady ? (
      <View style={styles.arRow}>
        <Pressable
          style={[styles.arBtn, styles.arPrimary]}
          onPress={async () => {
            haptic();
            const ok = await ar.place();
            if (!ok) Alert.alert('No paper found yet', 'Point the camera at the paper and move the phone slowly until the blue surface appears.');
          }}
          disabled={session.locked}
        >
          <Ionicons name="locate" size={16} color="#00131C" />
          <Text style={styles.arPrimaryText}>{ar.placed ? 'Re-place here' : 'Place on paper'}</Text>
        </Pressable>
        <Pressable
          style={styles.arBtn}
          onPress={() => setAlignment((a) => (a === 'any' ? 'horizontal' : a === 'horizontal' ? 'vertical' : 'any'))}
        >
          <Ionicons name="layers-outline" size={16} color={colors.text} />
          <Text style={styles.arBtnText}>
            {alignment === 'any' ? 'Any surface' : alignment === 'horizontal' ? 'Table' : 'Wall / easel'}
          </Text>
        </Pressable>
        <Pressable style={styles.arBtn} onPress={() => ar.restart()}>
          <Ionicons name="reload" size={16} color={colors.text} />
        </Pressable>
      </View>
    ) : null;

  const statusText =
    mode === 'anchored'
      ? anchoredReady
        ? ar.message || 'Starting AR…'
        : undefined
      : session.locked
        ? 'Locked. Keep your phone still on a stand while tracing.'
        : 'Drag to move · pinch to resize · twist to rotate · double-tap to fit';

  return (
    <View style={styles.screen}>
      <StatusBar hidden={uiHidden} style="light" />

      {mode === 'free' ? (
        <GestureHandler values={values} locked={session.locked} onGestureEnd={onGestureEnd} style={StyleSheet.absoluteFill}>
          <CameraView camera={camera} />
          {camera.granted ? (
            <ImageOverlay
              uri={image.uri}
              imageWidth={image.width}
              imageHeight={image.height}
              values={values}
              opacity={session.opacity}
              mirrored={session.mirrored}
            />
          ) : null}
          {session.showGrid ? <GridOverlay divisions={settings.gridDivisions} /> : null}
        </GestureHandler>
      ) : anchoredReady && ar.NativeView ? (
        <>
          <ar.NativeView
            ref={ar.ref}
            style={StyleSheet.absoluteFill}
            imageUri={image.uri}
            opacity={session.opacity}
            mirrored={session.mirrored}
            locked={session.locked}
            showGrid={session.showGrid}
            gridDivisions={settings.gridDivisions}
            torchEnabled={camera.torch}
            widthMeters={session.anchored.widthMeters}
            rotation={session.anchored.rotation}
            planeAlignment={alignment}
            onStatusChange={ar.onStatusChange}
            onPlacementChange={ar.onPlacementChange}
            onTransformChange={onAnchoredTransform}
          />
        </>
      ) : (
        <AnchoredUnavailable
          reason={ar.availability}
          onUseFree={() => update({ mode: 'free' }, true)}
        />
      )}

      {uiHidden ? (
        <ShowUIButton onPress={() => setUiHidden(false)} />
      ) : (
        <DrawingControls
          mode={mode}
          onModeChange={setMode}
          anchoredAvailable={anchoredReady}
          opacity={session.opacity}
          onOpacityChange={(v) => setSession((s) => ({ ...s, opacity: v }))}
          onOpacityCommit={(v) => update({ opacity: v })}
          locked={session.locked}
          onToggleLock={toggleLock}
          showGrid={session.showGrid}
          onToggleGrid={() => update({ showGrid: !session.showGrid })}
          mirrored={session.mirrored}
          onToggleMirror={() => update({ mirrored: !session.mirrored })}
          torch={camera.torch}
          onToggleTorch={camera.toggleTorch}
          onZoomIn={() => zoom(1.15)}
          onZoomOut={() => zoom(1 / 1.15)}
          onReset={reset}
          onScreenshot={screenshot}
          onHideUI={() => setUiHidden(true)}
          onBack={() => router.back()}
          onEdit={() => router.push({ pathname: '/editor', params: { projectId: project.id, from: 'drawing' } })}
          bottomExtra={anchoredExtra}
          statusText={statusText}
          busy={busy}
        />
      )}
    </View>
  );
}

function AnchoredUnavailable({
  reason,
  onUseFree,
}: {
  reason: ReturnType<typeof useARSession>['availability'];
  onUseFree: () => void;
}) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.center, { padding: 28, backgroundColor: colors.bg }]}>
      <Ionicons name="cube-outline" size={56} color={colors.warn} />
      <Text style={styles.unavailTitle}>Anchored AR is not available here</Text>
      <Text style={styles.unavailBody}>
        {reason === 'needs-dev-build'
          ? 'You are running TraceAR inside Expo Go, which cannot load the custom ARKit code. Free mode works right now. To pin the image to the paper in 3D, install the TraceAR development build (see the README: "eas build --profile development").'
          : 'This iPhone does not support ARKit world tracking. Use Free mode with your phone on a stand.'}
      </Text>
      <Pressable style={styles.unavailBtn} onPress={onUseFree}>
        <Text style={styles.unavailBtnText}>Use Free mode</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center' },
  arRow: { flexDirection: 'row', gap: 8 },
  arBtn: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  arPrimary: { backgroundColor: colors.accent, flex: 1 },
  arPrimaryText: { color: '#00131C', fontWeight: '700' },
  arBtnText: { color: colors.text, fontWeight: '600', fontSize: 13 },
  unavailTitle: { color: colors.text, fontSize: 20, fontWeight: '700', marginTop: 14, textAlign: 'center' },
  unavailBody: { color: colors.textDim, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 10 },
  unavailBtn: {
    marginTop: 22,
    backgroundColor: colors.accent,
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: radius.pill,
  },
  unavailBtnText: { color: '#00131C', fontWeight: '800' },
});
