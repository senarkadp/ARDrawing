import { Fill, Group, ImageFormat, Skia, drawAsImage } from '@shopify/react-native-skia';
import React from 'react';

import { ImageAdjustments } from '@/types';

import { rotatedBounds } from './geometry';
import { TracingImage } from './TracingImage';

/** Longest edge of the exported tracing image. Keeps detail but stays GPU-friendly. */
export const MAX_EXPORT_EDGE = 2400;

export interface ExportResult {
  bytes: Uint8Array;
  width: number;
  height: number;
}

/**
 * Renders the working image with all adjustments (except preview zoom and
 * overlay opacity) into a PNG. Transparent background so rotated corners
 * stay invisible in AR.
 */
export async function renderTracingPng(
  sourceUri: string,
  adjustments: ImageAdjustments,
): Promise<ExportResult> {
  const data = await Skia.Data.fromURI(sourceUri);
  const image = Skia.Image.MakeImageFromEncoded(data);
  if (!image) throw new Error('Could not decode the image for export.');

  const srcW = image.width();
  const srcH = image.height();
  const scale = Math.min(1, MAX_EXPORT_EDGE / Math.max(srcW, srcH));
  const w = srcW * scale;
  const h = srcH * scale;
  const bounds = rotatedBounds(w, h, adjustments.fineRotation);
  const outW = Math.max(1, Math.round(bounds.width));
  const outH = Math.max(1, Math.round(bounds.height));

  // Edge detection reads neighbouring pixels: use ~1px per 700px of output so
  // the line weight matches what the user saw in the preview.
  const texel = Math.max(1, Math.round(Math.max(outW, outH) / 700));

  const element = (
    <Group>
      <Fill color="transparent" />
      <TracingImage
        image={image}
        adjustments={adjustments}
        x={(outW - w) / 2}
        y={(outH - h) / 2}
        width={w}
        height={h}
        texel={texel}
        applyOpacity={false}
      />
    </Group>
  );

  const rendered = await drawAsImage(element, { width: outW, height: outH });
  if (!rendered) throw new Error('Rendering the tracing image failed.');
  const bytes = rendered.encodeToBytes(ImageFormat.PNG, 100);
  return { bytes, width: outW, height: outH };
}
