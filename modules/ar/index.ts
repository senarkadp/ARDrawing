/**
 * JavaScript API for the local `TraceARKit` Expo module (ARKit).
 *
 * The native code lives in ./ios and is compiled only into a development or
 * EAS build. In Expo Go `isARKitAvailable()` returns false and the app uses
 * Free positioning mode instead. Nothing here throws in Expo Go.
 */
import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type { ComponentType, Ref } from 'react';
import type { ViewProps } from 'react-native';

import type { ARStatusEvent, AnchoredTransform } from '@/types';

interface TraceARKitNativeModule {
  isSupported(): boolean;
}

const NativeModule =
  Platform.OS === 'ios' ? requireOptionalNativeModule<TraceARKitNativeModule>('TraceARKit') : null;

/** Native module compiled in (dev/EAS build, not Expo Go). */
export function isARKitModuleInstalled(): boolean {
  return NativeModule != null;
}

/** Module installed AND this iPhone supports world tracking. */
export function isARKitAvailable(): boolean {
  try {
    return NativeModule?.isSupported() ?? false;
  } catch {
    return false;
  }
}

export type PlaneAlignment = 'horizontal' | 'vertical' | 'any';

export interface NativeARTraceViewProps extends ViewProps {
  imageUri?: string | null;
  opacity: number;
  mirrored: boolean;
  locked: boolean;
  showGrid: boolean;
  gridDivisions: number;
  torchEnabled: boolean;
  widthMeters: number;
  rotation: number;
  planeAlignment: PlaneAlignment;
  onStatusChange?: (e: { nativeEvent: ARStatusEvent }) => void;
  onTransformChange?: (e: { nativeEvent: AnchoredTransform }) => void;
  onPlacementChange?: (e: { nativeEvent: { placed: boolean } }) => void;
}

export interface NativeARTraceViewRef {
  placeAtCenter(): Promise<boolean>;
  resetPlacement(): Promise<void>;
  restartSession(): Promise<void>;
  takeSnapshot(): Promise<string>;
}

let cachedView: ComponentType<NativeARTraceViewProps & { ref?: Ref<NativeARTraceViewRef> }> | null =
  null;

/** Returns the native view component, or null when not compiled in. */
export function getNativeARTraceView() {
  if (!NativeModule) return null;
  if (!cachedView) {
    cachedView = requireNativeView<NativeARTraceViewProps>('TraceARKit') as unknown as ComponentType<
      NativeARTraceViewProps & { ref?: Ref<NativeARTraceViewRef> }
    >;
  }
  return cachedView;
}
