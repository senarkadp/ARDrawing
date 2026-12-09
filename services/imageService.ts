import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';

import { renderTracingPng } from '@/modules/imageProcessing';
import { copyInto, projectDir, screenshotsDir, tempDir, writeBytes } from '@/modules/storage';
import { CropRect, ImageAdjustments, ImageInfo } from '@/types';

/** Longest edge kept for imported photos. Keeps 12–48MP photos usable on-device. */
export const MAX_IMPORT_EDGE = 4096;

export class PermissionDeniedError extends Error {
  constructor(public readonly kind: 'camera' | 'photos' | 'save') {
    super(`${kind} permission denied`);
  }
}

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: false,
  quality: 1,
  exif: false,
  // Converts HEIC/HEIF to JPEG when needed so every step can decode it.
  preferredAssetRepresentationMode:
    ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
};

function firstAsset(result: ImagePicker.ImagePickerResult): ImageInfo | null {
  if (result.canceled || !result.assets?.length) return null;
  const a = result.assets[0];
  return { uri: a.uri, width: a.width, height: a.height };
}

/** Opens iOS Photos. Returns null if the user cancels. */
export async function pickFromLibrary(): Promise<ImageInfo | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted && perm.accessPrivileges !== 'limited') {
    throw new PermissionDeniedError('photos');
  }
  return firstAsset(await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS));
}

/** Opens the system camera to capture a new photo. Returns null if cancelled. */
export async function captureWithCamera(): Promise<ImageInfo | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new PermissionDeniedError('camera');
  return firstAsset(await ImagePicker.launchCameraAsync(PICKER_OPTIONS));
}

/**
 * Bakes EXIF orientation, caps the resolution and re-encodes as JPEG so the
 * rest of the app always gets an upright, decodable image.
 */
export async function normalizeImage(info: ImageInfo): Promise<ImageInfo> {
  const ctx = ImageManipulator.manipulate(info.uri);
  const longest = Math.max(info.width, info.height);
  if (longest > MAX_IMPORT_EDGE) {
    const s = MAX_IMPORT_EDGE / longest;
    ctx.resize({ width: Math.round(info.width * s), height: Math.round(info.height * s) });
  }
  const ref = await ctx.renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.95 });
  return { uri: out.uri, width: out.width, height: out.height };
}

/** Copies an imported image into the project's folder as original.jpg. */
export async function storeOriginal(projectId: string, info: ImageInfo): Promise<ImageInfo> {
  const normalized = await normalizeImage(info);
  const file = await copyInto(normalized.uri, projectDir(projectId), 'original.jpg');
  return { uri: file.uri, width: normalized.width, height: normalized.height };
}

export type GeometryOp =
  | { type: 'crop'; rect: CropRect }
  | { type: 'rotate'; degrees: 90 | -90 | 180 }
  | { type: 'flip'; axis: 'horizontal' | 'vertical' };

/**
 * Applies a destructive geometry edit (crop / 90° rotate / flip) to the
 * working image and stores the result as a new file in the project folder.
 */
export async function applyGeometry(
  projectId: string,
  source: ImageInfo,
  op: GeometryOp,
): Promise<ImageInfo> {
  const ctx = ImageManipulator.manipulate(source.uri);
  if (op.type === 'crop') ctx.crop(op.rect);
  if (op.type === 'rotate') ctx.rotate(op.degrees);
  if (op.type === 'flip') ctx.flip(op.axis);
  const ref = await ctx.renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.95 });
  const name = `working-${Date.now()}.jpg`;
  const file = await copyInto(out.uri, projectDir(projectId), name);
  return { uri: file.uri, width: out.width, height: out.height };
}

/** Renders the final tracing PNG (all filters applied) into the project folder. */
export async function exportTracingImage(
  projectId: string,
  workingUri: string,
  adjustments: ImageAdjustments,
): Promise<ImageInfo> {
  const result = await renderTracingPng(workingUri, adjustments);
  const file = await writeBytes(projectDir(projectId), `tracing-${Date.now()}.png`, result.bytes);
  return { uri: file.uri, width: result.width, height: result.height };
}

/** Saves an image file to the iOS photo library and keeps a copy in-app. */
export async function saveScreenshot(uri: string, toPhotos: boolean): Promise<string> {
  const kept = await copyInto(uri, screenshotsDir(), `screenshot-${Date.now()}.jpg`);
  if (toPhotos) {
    const perm = await MediaLibrary.requestPermissionsAsync(true);
    if (!perm.granted) throw new PermissionDeniedError('save');
    await MediaLibrary.Asset.create(kept.uri);
  }
  return kept.uri;
}

/** Writes raw bytes (e.g. a Skia-composited screenshot) to a temp file. */
export async function writeTempImage(bytes: Uint8Array, ext: 'png' | 'jpg'): Promise<string> {
  const f = await writeBytes(tempDir(), `tmp-${Date.now()}.${ext}`, bytes);
  return f.uri;
}

/** Deletes files in a project folder that are no longer referenced. */
export function cleanupUnreferenced(keep: (string | null | undefined)[], projectId: string): void {
  const keepSet = new Set(keep.filter(Boolean) as string[]);
  try {
    for (const entry of projectDir(projectId).list()) {
      if (entry instanceof File && !keepSet.has(entry.uri)) entry.delete();
    }
  } catch {
    // Best effort.
  }
}
