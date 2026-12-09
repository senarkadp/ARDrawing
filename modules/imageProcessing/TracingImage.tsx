import {
  Group,
  Image,
  RuntimeShader,
  SkImage,
} from '@shopify/react-native-skia';
import React from 'react';

import { ImageAdjustments } from '@/types';

import { buildUniforms, getTraceEffect, needsShader } from './shader';

interface Props {
  image: SkImage;
  adjustments: ImageAdjustments;
  /** Box the (unrotated) image is drawn into. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Sobel sample distance in device pixels. */
  texel?: number;
  /** Apply adjustments.opacity (editor preview) or draw fully opaque (export). */
  applyOpacity?: boolean;
  /** Bypass all filters (before/after comparison). */
  showOriginal?: boolean;
}

/**
 * Skia element that draws an image with every tracing adjustment applied.
 * Used both for the on-screen editor preview and for offscreen export.
 */
export function TracingImage({
  image,
  adjustments,
  x,
  y,
  width,
  height,
  texel = 1,
  applyOpacity = true,
  showOriginal = false,
}: Props) {
  const effect = getTraceEffect();
  const cx = x + width / 2;
  const cy = y + height / 2;
  const rad = (adjustments.fineRotation * Math.PI) / 180;
  const useShader = !showOriginal && effect && needsShader(adjustments);

  return (
    <Group
      opacity={applyOpacity ? adjustments.opacity : 1}
      origin={{ x: cx, y: cy }}
      transform={[{ rotate: rad }]}
    >
      <Image image={image} x={x} y={y} width={width} height={height} fit="fill">
        {useShader ? (
          <RuntimeShader source={effect} uniforms={buildUniforms(adjustments, texel)} />
        ) : null}
      </Image>
    </Group>
  );
}
