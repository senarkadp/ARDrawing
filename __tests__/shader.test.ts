jest.mock('@shopify/react-native-skia', () => ({ Skia: { RuntimeEffect: { Make: () => null } } }));

import { TRACE_SKSL, buildUniforms, needsShader } from '@/modules/imageProcessing/shader';
import { DEFAULT_ADJUSTMENTS } from '@/types';

describe('tracing shader', () => {
  it('passes every declared uniform', () => {
    const declared = [...TRACE_SKSL.matchAll(/uniform float (\w+);/g)].map((m) => m[1]).sort();
    expect(Object.keys(buildUniforms(DEFAULT_ADJUSTMENTS)).sort()).toEqual(declared);
  });

  it('disables threshold with a negative value', () => {
    expect(buildUniforms(DEFAULT_ADJUSTMENTS).threshold).toBe(-1);
    expect(buildUniforms({ ...DEFAULT_ADJUSTMENTS, thresholdEnabled: true, threshold: 0.4 }).threshold).toBe(0.4);
  });

  it('skips the shader for an unedited image', () => {
    expect(needsShader(DEFAULT_ADJUSTMENTS)).toBe(false);
    expect(needsShader({ ...DEFAULT_ADJUSTMENTS, edgeDetection: true })).toBe(true);
  });
});
