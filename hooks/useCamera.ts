import { CameraView, useCameraPermissions } from 'expo-camera';
import { useCallback, useRef, useState } from 'react';

/**
 * Live camera background for Free positioning mode (works in Expo Go).
 * Wraps permission handling, the flashlight and still capture.
 */
export function useCamera() {
  const ref = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [ready, setReady] = useState(false);

  const toggleTorch = useCallback(() => setTorch((t) => !t), []);

  const takePicture = useCallback(async () => {
    if (!ref.current || !ready) return null;
    const pic = await ref.current.takePictureAsync({
      quality: 0.9,
      skipProcessing: false,
    });
    return pic ? { uri: pic.uri, width: pic.width, height: pic.height } : null;
  }, [ready]);

  return {
    ref,
    permission,
    granted: permission?.granted ?? false,
    canAskAgain: permission?.canAskAgain ?? true,
    requestPermission,
    torch,
    setTorch,
    toggleTorch,
    ready,
    onCameraReady: () => setReady(true),
    takePicture,
  };
}
