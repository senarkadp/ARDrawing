import { Skia } from '@shopify/react-native-skia';

import { ImageAdjustments } from '@/types';

/**
 * One SkSL pass that implements every tracing adjustment on the GPU:
 * brightness → contrast → grayscale → edge detection (Sobel) → threshold → invert.
 *
 * It is used as an image filter (`<RuntimeShader>`), so `image` is the
 * already-drawn picture and `xy` is in device pixels. `texel` scales the Sobel
 * sampling distance so edges look the same at preview size and export size.
 */
export const TRACE_SKSL = `
uniform shader image;
uniform float brightness;
uniform float contrast;
uniform float grayscale;
uniform float edge;
uniform float edgeStrength;
uniform float threshold;
uniform float invert;
uniform float texel;

float3 adjust(float3 c) {
  c = c + brightness;
  c = (c - 0.5) * contrast + 0.5;
  return clamp(c, 0.0, 1.0);
}

float luma(float3 c) {
  return dot(c, float3(0.299, 0.587, 0.114));
}

float lumAt(float2 p) {
  float4 s = image.eval(p);
  float a = max(s.a, 0.0001);
  return luma(adjust(s.rgb / a));
}

half4 main(float2 xy) {
  float4 src = image.eval(xy);
  float alpha = src.a;
  if (alpha <= 0.0) {
    return half4(0.0);
  }
  float3 c = adjust(src.rgb / alpha);

  if (grayscale > 0.5) {
    c = float3(luma(c));
  }

  if (edge > 0.5) {
    float d = texel;
    float tl = lumAt(xy + float2(-d, -d));
    float tc = lumAt(xy + float2(0.0, -d));
    float tr = lumAt(xy + float2(d, -d));
    float ml = lumAt(xy + float2(-d, 0.0));
    float mr = lumAt(xy + float2(d, 0.0));
    float bl = lumAt(xy + float2(-d, d));
    float bc = lumAt(xy + float2(0.0, d));
    float br = lumAt(xy + float2(d, d));
    float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
    float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
    float mag = sqrt(gx * gx + gy * gy) * edgeStrength;
    c = float3(1.0 - clamp(mag, 0.0, 1.0));
  }

  if (threshold >= 0.0) {
    c = float3(step(threshold, luma(c)));
  }

  if (invert > 0.5) {
    c = 1.0 - c;
  }

  return half4(half3(c * alpha), half(alpha));
}
`;

let cached: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined;

export function getTraceEffect() {
  if (cached === undefined) {
    cached = Skia.RuntimeEffect.Make(TRACE_SKSL);
    if (!cached) {
      console.warn('[TraceAR] Failed to compile tracing shader');
    }
  }
  return cached;
}

/** True when the adjustments differ from a plain, unfiltered image. */
export function needsShader(a: ImageAdjustments): boolean {
  return (
    a.brightness !== 0 ||
    a.contrast !== 1 ||
    a.grayscale ||
    a.invert ||
    a.edgeDetection ||
    a.thresholdEnabled
  );
}

export function buildUniforms(a: ImageAdjustments, texel = 1) {
  return {
    brightness: a.brightness,
    contrast: a.contrast,
    grayscale: a.grayscale ? 1 : 0,
    edge: a.edgeDetection ? 1 : 0,
    edgeStrength: a.edgeStrength,
    threshold: a.thresholdEnabled ? a.threshold : -1,
    invert: a.invert ? 1 : 0,
    texel,
  };
}
