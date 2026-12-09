import { Camera, PermissionResponse } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import { Linking } from 'react-native';

export type PermissionState = 'granted' | 'denied' | 'undetermined';

function toState(res: Pick<PermissionResponse, 'granted' | 'canAskAgain'> | null): PermissionState {
  if (!res) return 'undetermined';
  if (res.granted) return 'granted';
  return res.canAskAgain ? 'undetermined' : 'denied';
}

export async function ensureCameraPermission(): Promise<PermissionState> {
  const current = await Camera.getCameraPermissionsAsync();
  if (current.granted) return 'granted';
  if (!current.canAskAgain) return 'denied';
  return toState(await Camera.requestCameraPermissionsAsync());
}

export async function ensurePhotoLibraryPermission(): Promise<PermissionState> {
  const res = await ImagePicker.requestMediaLibraryPermissionsAsync();
  return toState(res);
}

/** Write-only access is enough for saving screenshots. */
export async function ensureSavePermission(): Promise<PermissionState> {
  const res = await MediaLibrary.requestPermissionsAsync(true);
  return toState(res);
}

export function openAppSettings(): void {
  Linking.openSettings().catch(() => undefined);
}
