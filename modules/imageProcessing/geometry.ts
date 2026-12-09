import { AspectRatioPreset, CropRect } from '@/types';

export const ASPECT_PRESETS: { key: AspectRatioPreset; label: string; ratio: number | null }[] = [
  { key: 'free', label: 'Free', ratio: null },
  { key: '1:1', label: '1:1', ratio: 1 },
  { key: '4:3', label: '4:3', ratio: 4 / 3 },
  { key: '3:4', label: '3:4', ratio: 3 / 4 },
  { key: '16:9', label: '16:9', ratio: 16 / 9 },
  { key: '9:16', label: '9:16', ratio: 9 / 16 },
  { key: 'A4', label: 'A4', ratio: 210 / 297 },
];

export function ratioFor(preset: AspectRatioPreset): number | null {
  return ASPECT_PRESETS.find((p) => p.key === preset)?.ratio ?? null;
}

/** Largest centred rect of the given aspect ratio that fits inside w×h. */
export function centeredRectForRatio(w: number, h: number, ratio: number | null): CropRect {
  if (!ratio) return { originX: 0, originY: 0, width: w, height: h };
  let width = w;
  let height = w / ratio;
  if (height > h) {
    height = h;
    width = h * ratio;
  }
  return { originX: (w - width) / 2, originY: (h - height) / 2, width, height };
}

/** Fit a w×h box inside maxW×maxH (contain). */
export function fitContain(w: number, h: number, maxW: number, maxH: number) {
  const s = Math.min(maxW / w, maxH / h);
  return { width: w * s, height: h * s, scale: s };
}

/** Bounding box of a w×h rectangle rotated by `deg` degrees. */
export function rotatedBounds(w: number, h: number, deg: number) {
  const r = (Math.abs(deg) * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { width: w * c + h * s, height: w * s + h * c };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function roundCrop(rect: CropRect, maxW: number, maxH: number): CropRect {
  const originX = clamp(Math.round(rect.originX), 0, maxW - 1);
  const originY = clamp(Math.round(rect.originY), 0, maxH - 1);
  return {
    originX,
    originY,
    width: clamp(Math.round(rect.width), 1, maxW - originX),
    height: clamp(Math.round(rect.height), 1, maxH - originY),
  };
}
