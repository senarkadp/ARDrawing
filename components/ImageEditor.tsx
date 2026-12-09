import { Canvas, Fill, Group, useImage } from '@shopify/react-native-skia';
import React, { MutableRefObject, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import {
  TracingImage,
  centeredRectForRatio,
  fitContain,
  rotatedBounds,
} from '@/modules/imageProcessing';
import { CropRect, ImageAdjustments } from '@/types';

import { colors } from './theme';

export type CropRectGetter = () => CropRect | null;

interface Props {
  uri: string;
  imageWidth: number;
  imageHeight: number;
  adjustments: ImageAdjustments;
  /** Show the unfiltered image (press-and-hold compare). */
  showOriginal?: boolean;
  /** Show the crop box instead of zoom/pan preview. */
  cropMode?: boolean;
  /** null = freeform */
  cropRatio?: number | null;
  /** Filled with a function returning the crop rect in source pixels. */
  cropRef?: MutableRefObject<CropRectGetter | null>;
  /** Pinch in the preview changes zoom; reported when the pinch ends. */
  onZoomChange?: (zoom: number) => void;
}

const MIN_CROP = 40;
const PAPER = '#F2F0EA';

/**
 * Live Skia preview of the tracing image with every adjustment applied,
 * drawn on a paper-coloured background so opacity looks like it will on paper.
 * Pinch / drag to magnify details. In crop mode, shows a resizable crop box.
 */
export function ImageEditor({
  uri,
  imageWidth,
  imageHeight,
  adjustments,
  showOriginal = false,
  cropMode = false,
  cropRatio = null,
  cropRef,
  onZoomChange,
}: Props) {
  const image = useImage(uri);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) =>
    setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  // Box the unrotated image is drawn in, sized so the rotated image still fits.
  const rotation = cropMode ? 0 : adjustments.fineRotation;
  const layout = useMemo(() => {
    if (!size.w || !size.h) return null;
    const pad = 16;
    const rb = rotatedBounds(imageWidth, imageHeight, rotation);
    const fit = fitContain(rb.width, rb.height, size.w - pad * 2, size.h - pad * 2);
    const w = imageWidth * fit.scale;
    const h = imageHeight * fit.scale;
    return { x: (size.w - w) / 2, y: (size.h - h) / 2, w, h, scale: fit.scale };
  }, [size, imageWidth, imageHeight, rotation]);

  // ---------- Preview zoom & pan (Skia transform, stays sharp) ----------
  const zoom = useSharedValue(adjustments.zoom);
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  const startZoom = useSharedValue(1);
  const startPan = useSharedValue({ x: 0, y: 0 });

  useEffect(() => {
    zoom.value = withTiming(adjustments.zoom, { duration: 120 });
    if (adjustments.zoom <= 1.001) {
      panX.value = withTiming(0);
      panY.value = withTiming(0);
    }
  }, [adjustments.zoom, panX, panY, zoom]);

  useEffect(() => {
    if (cropMode) {
      zoom.value = 1;
      panX.value = 0;
      panY.value = 0;
    } else {
      zoom.value = adjustments.zoom;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cropMode]);

  const transform = useDerivedValue(() => [
    { translateX: panX.value },
    { translateY: panY.value },
    { scale: zoom.value },
  ]);
  const origin = useMemo(() => ({ x: size.w / 2, y: size.h / 2 }), [size]);

  const previewGesture = useMemo(() => {
    const pinch = Gesture.Pinch()
      .enabled(!cropMode)
      .onStart(() => {
        startZoom.value = zoom.value;
      })
      .onUpdate((e) => {
        zoom.value = Math.min(6, Math.max(1, startZoom.value * e.scale));
      })
      .onEnd(() => {
        if (onZoomChange) scheduleOnRN(onZoomChange, Math.round(zoom.value * 100) / 100);
      });
    const pan = Gesture.Pan()
      .enabled(!cropMode)
      .onStart(() => {
        startPan.value = { x: panX.value, y: panY.value };
      })
      .onUpdate((e) => {
        if (zoom.value <= 1.001) return;
        const limX = (size.w * (zoom.value - 1)) / 2;
        const limY = (size.h * (zoom.value - 1)) / 2;
        panX.value = Math.min(limX, Math.max(-limX, startPan.value.x + e.translationX));
        panY.value = Math.min(limY, Math.max(-limY, startPan.value.y + e.translationY));
      });
    const doubleTap = Gesture.Tap()
      .enabled(!cropMode)
      .numberOfTaps(2)
      .onEnd(() => {
        const next = zoom.value > 1.5 ? 1 : 2.5;
        zoom.value = withTiming(next);
        if (next === 1) {
          panX.value = withTiming(0);
          panY.value = withTiming(0);
        }
        if (onZoomChange) scheduleOnRN(onZoomChange, next);
      });
    return Gesture.Simultaneous(pinch, pan, doubleTap);
  }, [cropMode, onZoomChange, panX, panY, size, startPan, startZoom, zoom]);

  // ---------- Crop box ----------
  const bx = layout?.x ?? 0;
  const by = layout?.y ?? 0;
  const bw = layout?.w ?? 0;
  const bh = layout?.h ?? 0;
  const cx = useSharedValue(0);
  const cy = useSharedValue(0);
  const cw = useSharedValue(0);
  const ch = useSharedValue(0);
  const cropStart = useSharedValue({ x: 0, y: 0, w: 0, h: 0 });

  useEffect(() => {
    if (!layout || !cropMode) return;
    const r = centeredRectForRatio(bw, bh, cropRatio);
    cx.value = bx + r.originX;
    cy.value = by + r.originY;
    cw.value = r.width;
    ch.value = r.height;
  }, [layout, cropMode, cropRatio, bx, by, bw, bh, cx, cy, cw, ch]);

  useEffect(() => {
    if (!cropRef) return;
    cropRef.current = () => {
      if (!layout) return null;
      const s = layout.scale;
      return {
        originX: (cx.value - bx) / s,
        originY: (cy.value - by) / s,
        width: cw.value / s,
        height: ch.value / s,
      };
    };
  }, [cropRef, layout, bx, by, cx, cy, cw, ch]);

  const moveGesture = useMemo(
    () =>
      Gesture.Pan()
        .onStart(() => {
          cropStart.value = { x: cx.value, y: cy.value, w: cw.value, h: ch.value };
        })
        .onUpdate((e) => {
          const s = cropStart.value;
          cx.value = Math.min(bx + bw - s.w, Math.max(bx, s.x + e.translationX));
          cy.value = Math.min(by + bh - s.h, Math.max(by, s.y + e.translationY));
        }),
    [bx, by, bw, bh, cropStart, cx, cy, cw, ch],
  );

  const cornerGesture = (corner: 'tl' | 'tr' | 'bl' | 'br') =>
    Gesture.Pan()
      .onStart(() => {
        cropStart.value = { x: cx.value, y: cy.value, w: cw.value, h: ch.value };
      })
      .onUpdate((e) => {
        const s = cropStart.value;
        const left = corner === 'tl' || corner === 'bl';
        const top = corner === 'tl' || corner === 'tr';
        const ax = left ? s.x + s.w : s.x;
        const ay = top ? s.y + s.h : s.y;
        const px = (left ? s.x : s.x + s.w) + e.translationX;
        const py = (top ? s.y : s.y + s.h) + e.translationY;
        const maxW = left ? ax - bx : bx + bw - ax;
        const maxH = top ? ay - by : by + bh - ay;
        let w = Math.min(maxW, Math.max(MIN_CROP, left ? ax - px : px - ax));
        let h = Math.min(maxH, Math.max(MIN_CROP, top ? ay - py : py - ay));
        if (cropRatio) {
          h = w / cropRatio;
          if (h > maxH) {
            h = maxH;
            w = h * cropRatio;
          }
        }
        cw.value = w;
        ch.value = h;
        cx.value = left ? ax - w : ax;
        cy.value = top ? ay - h : ay;
      });

  const boxStyle = useAnimatedStyle(() => ({
    left: cx.value,
    top: cy.value,
    width: cw.value,
    height: ch.value,
  }));
  const shadeTop = useAnimatedStyle(() => ({ top: 0, left: 0, right: 0, height: cy.value }));
  const shadeBottom = useAnimatedStyle(() => ({ top: cy.value + ch.value, left: 0, right: 0, bottom: 0 }));
  const shadeLeft = useAnimatedStyle(() => ({ top: cy.value, height: ch.value, left: 0, width: cx.value }));
  const shadeRight = useAnimatedStyle(() => ({
    top: cy.value,
    height: ch.value,
    left: cx.value + cw.value,
    right: 0,
  }));

  return (
    <View style={styles.container} onLayout={onLayout}>
      {!image || !layout ? (
        <ActivityIndicator color={colors.accent} style={StyleSheet.absoluteFill} />
      ) : (
        <GestureDetector gesture={previewGesture}>
          <View style={StyleSheet.absoluteFill} collapsable={false}>
            <Canvas style={StyleSheet.absoluteFill}>
              <Fill color={PAPER} />
              <Group transform={transform} origin={origin}>
                <TracingImage
                  image={image}
                  adjustments={cropMode ? { ...adjustments, fineRotation: 0, opacity: 1 } : adjustments}
                  x={layout.x}
                  y={layout.y}
                  width={layout.w}
                  height={layout.h}
                  showOriginal={showOriginal}
                />
              </Group>
            </Canvas>
          </View>
        </GestureDetector>
      )}

      {cropMode && layout ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Animated.View pointerEvents="none" style={[styles.shade, shadeTop]} />
          <Animated.View pointerEvents="none" style={[styles.shade, shadeBottom]} />
          <Animated.View pointerEvents="none" style={[styles.shade, shadeLeft]} />
          <Animated.View pointerEvents="none" style={[styles.shade, shadeRight]} />
          <GestureDetector gesture={moveGesture}>
            <Animated.View style={[styles.cropBox, boxStyle]}>
              <View pointerEvents="none" style={[styles.third, { left: '33.3%' }]} />
              <View pointerEvents="none" style={[styles.third, { left: '66.6%' }]} />
              <View pointerEvents="none" style={[styles.thirdH, { top: '33.3%' }]} />
              <View pointerEvents="none" style={[styles.thirdH, { top: '66.6%' }]} />
              {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
                <GestureDetector key={c} gesture={cornerGesture(c)}>
                  <View
                    style={[
                      styles.handle,
                      c.includes('t') ? { top: -14 } : { bottom: -14 },
                      c.includes('l') ? { left: -14 } : { right: -14 },
                    ]}
                  >
                    <View style={styles.handleDot} />
                  </View>
                </GestureDetector>
              ))}
            </Animated.View>
          </GestureDetector>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1A1A22', overflow: 'hidden' },
  shade: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.55)' },
  cropBox: { position: 'absolute', borderWidth: 2, borderColor: '#fff' },
  third: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(255,255,255,0.5)' },
  thirdH: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.5)' },
  handle: { position: 'absolute', width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  handleDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.accent, borderWidth: 2, borderColor: '#fff' },
});
