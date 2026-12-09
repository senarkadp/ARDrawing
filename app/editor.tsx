import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CropRectGetter, ImageEditor } from '@/components/ImageEditor';
import { OpacitySlider } from '@/components/OpacitySlider';
import { colors, radius } from '@/components/theme';
import { useImageEditor } from '@/hooks/useImageEditor';
import { ASPECT_PRESETS, ratioFor, roundCrop } from '@/modules/imageProcessing';
import { AspectRatioPreset, ImageAdjustments } from '@/types';

type Tool = 'crop' | 'rotate' | 'flip' | 'adjust' | 'filters' | 'opacity' | 'zoom';

const TOOLS: { key: Tool; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { key: 'crop', label: 'Crop', icon: 'crop' },
  { key: 'rotate', label: 'Rotate', icon: 'refresh' },
  { key: 'flip', label: 'Flip', icon: 'swap-horizontal' },
  { key: 'adjust', label: 'Light', icon: 'sunny-outline' },
  { key: 'filters', label: 'Lines', icon: 'brush-outline' },
  { key: 'opacity', label: 'Opacity', icon: 'water-outline' },
  { key: 'zoom', label: 'Zoom', icon: 'search' },
];

const PRESETS: { label: string; patch: Partial<ImageAdjustments> }[] = [
  { label: 'Photo', patch: { grayscale: false, edgeDetection: false, thresholdEnabled: false, invert: false, brightness: 0, contrast: 1 } },
  { label: 'Sketch', patch: { grayscale: true, edgeDetection: true, edgeStrength: 2.5, thresholdEnabled: false, invert: false, contrast: 1.2 } },
  { label: 'Ink lines', patch: { grayscale: true, edgeDetection: true, edgeStrength: 3, thresholdEnabled: true, threshold: 0.6, invert: false } },
  { label: 'High contrast', patch: { grayscale: true, edgeDetection: false, thresholdEnabled: true, threshold: 0.5, contrast: 1.4 } },
  { label: 'B&W', patch: { grayscale: true, edgeDetection: false, thresholdEnabled: false, contrast: 1.15 } },
];

export default function EditorScreen() {
  const { projectId, from } = useLocalSearchParams<{ projectId: string; from?: string }>();
  const insets = useSafeAreaInsets();
  const ed = useImageEditor(projectId);
  const [tool, setTool] = useState<Tool>('filters');
  const [aspect, setAspect] = useState<AspectRatioPreset>('free');
  const [comparing, setComparing] = useState(false);
  const cropRef = useRef<CropRectGetter | null>(null);
  const a = ed.adjustments;

  const applyCrop = async () => {
    const rect = cropRef.current?.();
    if (!rect || !ed.working) return;
    await ed.crop(roundCrop(rect, ed.working.width, ed.working.height));
    setTool('filters');
  };

  const startTracing = async () => {
    try {
      const saved = await ed.finish();
      if (!saved) return;
      // Opened from the drawing screen: go back to it instead of stacking a
      // second drawing screen (and a second camera) on top.
      if (from === 'drawing' && router.canGoBack()) router.back();
      else router.push({ pathname: '/ar-drawing', params: { projectId: saved.id } });
    } catch (e) {
      Alert.alert('Could not prepare image', e instanceof Error ? e.message : String(e));
    }
  };

  const confirmReset = () =>
    Alert.alert('Start over?', 'Go back to the original photo and remove all edits.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: () => ed.resetAll() },
    ]);

  if (!ed.working) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const toggle = (label: string, key: 'grayscale' | 'edgeDetection' | 'thresholdEnabled' | 'invert') => (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        value={a[key]}
        onValueChange={(v) => {
          ed.beginAdjustment();
          ed.setAdjustment(key, v);
        }}
        trackColor={{ true: colors.accent, false: colors.border }}
      />
    </View>
  );

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: ed.project?.name ?? 'Prepare for tracing',
          headerRight: () => (
            <View style={styles.headerBtns}>
              <Pressable onPress={ed.undo} disabled={!ed.canUndo} hitSlop={8} accessibilityLabel="Undo">
                <Ionicons name="arrow-undo" size={22} color={ed.canUndo ? colors.text : colors.border} />
              </Pressable>
              <Pressable onPress={confirmReset} hitSlop={8} accessibilityLabel="Reset all edits">
                <Ionicons name="trash-bin-outline" size={21} color={colors.text} />
              </Pressable>
            </View>
          ),
        }}
      />

      <View style={styles.preview}>
        <ImageEditor
          uri={ed.working.uri}
          imageWidth={ed.working.width}
          imageHeight={ed.working.height}
          adjustments={a}
          showOriginal={comparing}
          cropMode={tool === 'crop'}
          cropRatio={ratioFor(aspect)}
          cropRef={cropRef}
          onZoomChange={(z) => ed.setAdjustment('zoom', z)}
        />
        {tool !== 'crop' && (
          <Pressable
            onPressIn={() => setComparing(true)}
            onPressOut={() => setComparing(false)}
            style={styles.compare}
            accessibilityLabel="Hold to compare with original"
          >
            <Ionicons name="git-compare-outline" size={18} color={colors.text} />
            <Text style={styles.compareText}>Hold to compare</Text>
          </Pressable>
        )}
        {ed.busy ? (
          <View style={styles.busy}>
            <ActivityIndicator color={colors.accent} size="large" />
            <Text style={styles.busyText}>{ed.busy}</Text>
          </View>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.toolbar} contentContainerStyle={styles.toolbarContent}>
        {TOOLS.map((t) => (
          <Pressable key={t.key} onPress={() => setTool(t.key)} style={[styles.toolBtn, tool === t.key && styles.toolActive]}>
            <Ionicons name={t.icon} size={20} color={tool === t.key ? '#00131C' : colors.text} />
            <Text style={[styles.toolText, tool === t.key && { color: '#00131C' }]}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.panel}>
        {tool === 'crop' && (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {ASPECT_PRESETS.map((p) => (
                <Pressable key={p.key} onPress={() => setAspect(p.key)} style={[styles.chip, aspect === p.key && styles.chipActive]}>
                  <Text style={[styles.chipText, aspect === p.key && { color: '#00131C' }]}>{p.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable style={styles.actionBtn} onPress={applyCrop}>
              <Ionicons name="checkmark" size={20} color="#00131C" />
              <Text style={styles.actionText}>Apply crop</Text>
            </Pressable>
          </>
        )}

        {tool === 'rotate' && (
          <>
            <View style={styles.btnRow}>
              <Pressable style={styles.secBtn} onPress={() => ed.rotate90('left')}>
                <Ionicons name="return-up-back" size={20} color={colors.text} />
                <Text style={styles.secText}>90° left</Text>
              </Pressable>
              <Pressable style={styles.secBtn} onPress={() => ed.rotate90('right')}>
                <Ionicons name="return-up-forward" size={20} color={colors.text} />
                <Text style={styles.secText}>90° right</Text>
              </Pressable>
            </View>
            <OpacitySlider
              label="Fine"
              min={-45}
              max={45}
              step={0.5}
              value={a.fineRotation}
              onSlidingStart={ed.beginAdjustment}
              onChange={(v) => ed.setAdjustment('fineRotation', v)}
              format={(v) => `${v.toFixed(1)}°`}
            />
          </>
        )}

        {tool === 'flip' && (
          <View style={styles.btnRow}>
            <Pressable style={styles.secBtn} onPress={() => ed.flip('horizontal')}>
              <Ionicons name="swap-horizontal" size={20} color={colors.text} />
              <Text style={styles.secText}>Horizontal</Text>
            </Pressable>
            <Pressable style={styles.secBtn} onPress={() => ed.flip('vertical')}>
              <Ionicons name="swap-vertical" size={20} color={colors.text} />
              <Text style={styles.secText}>Vertical</Text>
            </Pressable>
          </View>
        )}

        {tool === 'adjust' && (
          <>
            <OpacitySlider
              label="Brightness"
              min={-1}
              max={1}
              value={a.brightness}
              onSlidingStart={ed.beginAdjustment}
              onChange={(v) => ed.setAdjustment('brightness', v)}
              format={(v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}`}
            />
            <OpacitySlider
              label="Contrast"
              min={0}
              max={3}
              value={a.contrast}
              onSlidingStart={ed.beginAdjustment}
              onChange={(v) => ed.setAdjustment('contrast', v)}
              format={(v) => `${Math.round(v * 100)}%`}
            />
          </>
        )}

        {tool === 'filters' && (
          <ScrollView style={{ maxHeight: 210 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {PRESETS.map((p) => (
                <Pressable
                  key={p.label}
                  style={styles.chip}
                  onPress={() => {
                    ed.beginAdjustment();
                    (Object.keys(p.patch) as (keyof ImageAdjustments)[]).forEach((k) =>
                      ed.setAdjustment(k, p.patch[k] as never),
                    );
                  }}
                >
                  <Text style={styles.chipText}>{p.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            {toggle('Grayscale', 'grayscale')}
            {toggle('Edge detection (outlines)', 'edgeDetection')}
            {a.edgeDetection && (
              <OpacitySlider
                label="Line weight"
                min={0.5}
                max={6}
                value={a.edgeStrength}
                onSlidingStart={ed.beginAdjustment}
                onChange={(v) => ed.setAdjustment('edgeStrength', v)}
                format={(v) => v.toFixed(1)}
              />
            )}
            {toggle('Threshold (black & white lines)', 'thresholdEnabled')}
            {a.thresholdEnabled && (
              <OpacitySlider
                label="Level"
                min={0.05}
                max={0.95}
                value={a.threshold}
                onSlidingStart={ed.beginAdjustment}
                onChange={(v) => ed.setAdjustment('threshold', v)}
              />
            )}
            {toggle('Invert colours', 'invert')}
          </ScrollView>
        )}

        {tool === 'opacity' && (
          <>
            <OpacitySlider
              value={a.opacity}
              onSlidingStart={ed.beginAdjustment}
              onChange={(v) => ed.setAdjustment('opacity', v)}
            />
            <Text style={styles.hint}>This is how see-through the picture starts in drawing mode. You can change it there too.</Text>
          </>
        )}

        {tool === 'zoom' && (
          <>
            <OpacitySlider
              label="Zoom"
              min={1}
              max={6}
              value={a.zoom}
              onChange={(v) => ed.setAdjustment('zoom', v)}
              format={(v) => `${v.toFixed(1)}×`}
            />
            <Text style={styles.hint}>Pinch or double-tap the picture to magnify details. Drag to look around. Zoom only affects this preview.</Text>
          </>
        )}
      </View>

      <Pressable
        style={[styles.start, { marginBottom: insets.bottom + 10 }]}
        onPress={startTracing}
        disabled={!!ed.busy || tool === 'crop'}
      >
        <Ionicons name="scan-outline" size={22} color="#00131C" />
        <Text style={styles.startText}>{tool === 'crop' ? 'Apply crop first' : 'Start AR drawing'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  headerBtns: { flexDirection: 'row', gap: 18, alignItems: 'center' },
  preview: { flex: 1, marginHorizontal: 12, borderRadius: radius.md, overflow: 'hidden' },
  compare: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    backgroundColor: colors.overlayBg,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  compareText: { color: colors.text, fontSize: 12 },
  busy: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  busyText: { color: colors.text },
  toolbar: { flexGrow: 0, marginTop: 10 },
  toolbarContent: { paddingHorizontal: 12, gap: 8 },
  toolBtn: {
    alignItems: 'center',
    gap: 3,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    minWidth: 64,
  },
  toolActive: { backgroundColor: colors.accent },
  toolText: { color: colors.text, fontSize: 12, fontWeight: '600' },
  panel: { paddingHorizontal: 16, paddingTop: 10, minHeight: 130, gap: 6 },
  chips: { gap: 8, paddingVertical: 4 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.cardAlt },
  chipActive: { backgroundColor: colors.accent },
  chipText: { color: colors.text, fontWeight: '600', fontSize: 13 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  toggleLabel: { color: colors.text, fontSize: 15 },
  btnRow: { flexDirection: 'row', gap: 10 },
  secBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardAlt,
    paddingVertical: 12,
    borderRadius: radius.md,
  },
  secText: { color: colors.text, fontWeight: '600' },
  actionBtn: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    paddingVertical: 12,
    borderRadius: radius.md,
    marginTop: 6,
  },
  actionText: { color: '#00131C', fontWeight: '700' },
  hint: { color: colors.textDim, fontSize: 12, lineHeight: 17 },
  start: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 16,
    borderRadius: radius.md,
  },
  startText: { color: '#00131C', fontWeight: '800', fontSize: 16 },
});
