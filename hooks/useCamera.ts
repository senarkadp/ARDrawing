import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

/** How long to wait for the preview before remounting the camera. */
const READY_TIMEOUT_MS = 3500;
const MAX_AUTO_RESTARTS = 3;

/**
 * Live camera background for Free positioning mode (works in Expo Go).
 *
 * The camera is only mounted while this screen is focused and the app is in
 * the foreground, and it is remounted with a fresh key every time the screen
 * comes back into focus. That releases the camera when another screen (the
 * editor, the system camera from the image picker, a second drawing screen)
 * needs it, and guarantees a fresh preview when you return. A watchdog
 * remounts the camera if the preview doesn't start.
 */
export function useCamera() {
  const ref = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const isFocused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [torch, setTorch] = useState(false);
  const [ready, setReady] = useState(false);
  const [mountKey, setMountKey] = useState(0);
  const [failed, setFailed] = useState(false);
  const autoRestarts = useRef(0);

  const granted = permission?.granted ?? false;
  const active = granted && isFocused && appActive;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);

  /** Throw away the current camera view and mount a new one. */
  const restart = useCallback(() => {
    setReady(false);
    setFailed(false);
    setMountKey((k) => k + 1);
  }, []);

  // Fresh camera every time the screen becomes active again.
  useEffect(() => {
    if (active) {
      autoRestarts.current = 0;
      restart();
    } else {
      setReady(false);
      setTorch(false);
    }
  }, [active, restart]);

  // Watchdog: if the preview hasn't started, remount it a few times.
  useEffect(() => {
    if (!active || ready) return;
    const t = setTimeout(() => {
      if (autoRestarts.current < MAX_AUTO_RESTARTS) {
        autoRestarts.current += 1;
        restart();
      } else {
        setFailed(true);
      }
    }, READY_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [active, ready, mountKey, restart]);

  const onCameraReady = useCallback(() => {
    setReady(true);
    setFailed(false);
    autoRestarts.current = 0;
  }, []);

  const onMountError = useCallback(() => {
    setReady(false);
    if (autoRestarts.current < MAX_AUTO_RESTARTS) {
      autoRestarts.current += 1;
      setTimeout(restart, 400);
    } else {
      setFailed(true);
    }
  }, [restart]);

  const toggleTorch = useCallback(() => setTorch((t) => !t), []);

  const takePicture = useCallback(async () => {
    if (!ref.current || !ready) return null;
    const pic = await ref.current.takePictureAsync({ quality: 0.9, skipProcessing: false });
    return pic ? { uri: pic.uri, width: pic.width, height: pic.height } : null;
  }, [ready]);

  return {
    ref,
    permission,
    granted,
    canAskAgain: permission?.canAskAgain ?? true,
    requestPermission,
    active,
    mountKey,
    ready,
    failed,
    restart: () => {
      autoRestarts.current = 0;
      restart();
    },
    torch,
    setTorch,
    toggleTorch,
    onCameraReady,
    onMountError,
    takePicture,
  };
}
