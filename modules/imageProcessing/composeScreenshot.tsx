import { Group, Image, ImageFormat, Skia, drawAsImage } from '@shopify/react-native-skia';
import React from 'react';

import { OverlayTransform } from '@/types';

import { fitContain } from './geometry';

interface ComposeArgs {
  cameraUri: string;
  overlayUri: string;
  screenW: number;
  screenH: number;
  /** Size of the overlay at scale 1 (see baseOverlaySize). */
  baseW: number;
  baseH: number;
  transform: OverlayTransform;
  opacity: number;
  mirrored: boolean;
  pixelRatio: number;
}

async function load(uri: string) {
  const data = await Skia.Data.fromURI(uri);
  const img = Skia.Image.MakeImageFromEncoded(data);
  if (!img) throw new Error('Could not decode image for screenshot.');
  return img;
}

/**
 * Rebuilds what the user sees in Free mode (camera photo + overlay at the
 * same position, rotation, scale, opacity and mirroring) as one JPEG.
 */
export async function composeFreeModeScreenshot(a: ComposeArgs): Promise<Uint8Array> {
  const [photo, overlay] = await Promise.all([load(a.cameraUri), load(a.overlayUri)]);
  const pr = Math.min(3, Math.max(1, a.pixelRatio));
  const W = Math.round(a.screenW * pr);
  const H = Math.round(a.screenH * pr);

  // Overlay image is "contain"-fitted inside its base box, like <Image resizeMode="contain">.
  const inner = fitContain(overlay.width(), overlay.height(), a.baseW, a.baseH);
  const t = a.transform;

  const element = (
    <Group transform={[{ scale: pr }]}>
      <Image image={photo} x={0} y={0} width={a.screenW} height={a.screenH} fit="cover" />
      <Group
        opacity={a.opacity}
        transform={[
          { translateX: a.screenW / 2 + t.translateX },
          { translateY: a.screenH / 2 + t.translateY },
          { rotate: t.rotation },
          { scale: t.scale },
          { scaleX: a.mirrored ? -1 : 1 },
        ]}
      >
        <Image
          image={overlay}
          x={-inner.width / 2}
          y={-inner.height / 2}
          width={inner.width}
          height={inner.height}
          fit="fill"
        />
      </Group>
    </Group>
  );

  const out = await drawAsImage(element, { width: W, height: H });
  if (!out) throw new Error('Screenshot rendering failed.');
  return out.encodeToBytes(ImageFormat.JPEG, 92);
}
