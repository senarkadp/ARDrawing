/** Shared TypeScript types for TraceAR. */

export type AspectRatioPreset = 'free' | '1:1' | '4:3' | '3:4' | '16:9' | '9:16' | 'A4';

export interface CropRect {
  /** All values are in source-image pixels. */
  originX: number;
  originY: number;
  width: number;
  height: number;
}

/** Non-destructive adjustments rendered live by the Skia shader. */
export interface ImageAdjustments {
  /** -1 … 1, 0 = unchanged */
  brightness: number;
  /** 0 … 3, 1 = unchanged */
  contrast: number;
  grayscale: boolean;
  invert: boolean;
  edgeDetection: boolean;
  /** 0.5 … 6, multiplier for the Sobel edge magnitude */
  edgeStrength: number;
  thresholdEnabled: boolean;
  /** 0 … 1 luminance cut-off */
  threshold: number;
  /** Fine rotation in degrees, -45 … 45 (90° steps are baked into the working image) */
  fineRotation: number;
  /** Preview-only magnification in the editor, 1 … 6 */
  zoom: number;
  /** Overlay opacity used when entering AR mode, 0.05 … 1 */
  opacity: number;
}

export const DEFAULT_ADJUSTMENTS: ImageAdjustments = {
  brightness: 0,
  contrast: 1,
  grayscale: false,
  invert: false,
  edgeDetection: false,
  edgeStrength: 2,
  thresholdEnabled: false,
  threshold: 0.5,
  fineRotation: 0,
  zoom: 1,
  opacity: 0.5,
};

export interface ImageInfo {
  uri: string;
  width: number;
  height: number;
}

export type PositioningMode = 'free' | 'anchored';

/** Where the overlay sits in Free positioning mode (screen space). */
export interface OverlayTransform {
  translateX: number;
  translateY: number;
  scale: number;
  /** radians */
  rotation: number;
}

export const DEFAULT_TRANSFORM: OverlayTransform = {
  translateX: 0,
  translateY: 0,
  scale: 1,
  rotation: 0,
};

/** Where the overlay sits in Anchored (ARKit) mode, relative to the detected plane. */
export interface AnchoredTransform {
  /** Physical width of the overlay in metres (A4 portrait width = 0.21). */
  widthMeters: number;
  /** radians around the plane normal */
  rotation: number;
}

export const DEFAULT_ANCHORED_TRANSFORM: AnchoredTransform = {
  widthMeters: 0.21,
  rotation: 0,
};

export interface TracingSession {
  mode: PositioningMode;
  opacity: number;
  mirrored: boolean;
  showGrid: boolean;
  locked: boolean;
  transform: OverlayTransform;
  anchored: AnchoredTransform;
}

export const DEFAULT_SESSION: TracingSession = {
  mode: 'free',
  opacity: 0.5,
  mirrored: false,
  showGrid: false,
  locked: false,
  transform: DEFAULT_TRANSFORM,
  anchored: DEFAULT_ANCHORED_TRANSFORM,
};

export interface Project {
  id: string;
  name: string;
  /** Copy of the imported photo, never modified. */
  originalUri: string;
  originalWidth: number;
  originalHeight: number;
  /** Original after crop / 90° rotation / flips. */
  workingUri: string;
  workingWidth: number;
  workingHeight: number;
  /** Final tracing image rendered with all adjustments (PNG). Null until exported. */
  tracingUri: string | null;
  tracingWidth: number | null;
  tracingHeight: number | null;
  adjustments: ImageAdjustments;
  session: TracingSession;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt: number | null;
  /** How many times the user has entered drawing mode with this project. */
  sessionCount: number;
}

export interface AppSettings {
  defaultOpacity: number;
  defaultMode: PositioningMode;
  keepScreenAwake: boolean;
  hapticsEnabled: boolean;
  gridDivisions: number;
  saveScreenshotsToPhotos: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  defaultOpacity: 0.5,
  defaultMode: 'free',
  keepScreenAwake: true,
  hapticsEnabled: true,
  gridDivisions: 4,
  saveScreenshotsToPhotos: true,
};

export type ARTrackingStatus =
  | 'unsupported'
  | 'initializing'
  | 'searching'
  | 'planeDetected'
  | 'placed'
  | 'limited'
  | 'interrupted'
  | 'failed';

export interface ARStatusEvent {
  status: ARTrackingStatus;
  message: string;
}
