import React from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { fitContain } from '@/modules/imageProcessing';

import { TransformValues } from './GestureHandler';

interface Props {
  uri: string;
  imageWidth: number;
  imageHeight: number;
  values: TransformValues;
  opacity: number;
  mirrored: boolean;
}

/** Size the overlay starts at (scale = 1): 90% of the screen width, contained. */
export function baseOverlaySize(
  imageWidth: number,
  imageHeight: number,
  screenW: number,
  screenH: number,
) {
  return fitContain(imageWidth, imageHeight, screenW * 0.9, screenH * 0.75);
}

/**
 * The semi-transparent reference image drawn over the live camera in
 * Free positioning mode. Transform comes from shared values (UI thread).
 */
export function ImageOverlay({ uri, imageWidth, imageHeight, values, opacity, mirrored }: Props) {
  const { width: sw, height: sh } = useWindowDimensions();
  const size = baseOverlaySize(imageWidth, imageHeight, sw, sh);

  const animated = useAnimatedStyle(() => ({
    transform: [
      { translateX: values.tx.value },
      { translateY: values.ty.value },
      { rotate: `${values.rotation.value}rad` },
      { scale: values.scale.value },
    ],
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={styles.center}>
        <Animated.View style={[{ width: size.width, height: size.height }, animated]}>
          <Image
            source={{ uri }}
            resizeMode="contain"
            style={[
              StyleSheet.absoluteFill,
              { opacity, transform: [{ scaleX: mirrored ? -1 : 1 }] },
            ]}
          />
        </Animated.View>
      </View>
    </View>
  );
}

/** Screen-space alignment grid (rule-of-N) used in both modes. */
export function GridOverlay({ divisions = 4 }: { divisions?: number }) {
  const lines = Array.from({ length: divisions - 1 }, (_, i) => ((i + 1) / divisions) * 100);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {lines.map((p) => (
        <View key={`v${p}`} style={[styles.v, { left: `${p}%` }]} />
      ))}
      {lines.map((p) => (
        <View key={`h${p}`} style={[styles.h, { top: `${p}%` }]} />
      ))}
      <View style={styles.crossV} />
      <View style={styles.crossH} />
    </View>
  );
}

const line = 'rgba(79,195,247,0.55)';
const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  v: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth * 2, backgroundColor: line },
  h: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth * 2, backgroundColor: line },
  crossV: { position: 'absolute', left: '50%', top: '47%', height: '6%', width: 2, marginLeft: -1, backgroundColor: '#fff' },
  crossH: { position: 'absolute', top: '50%', left: '47%', width: '6%', height: 2, marginTop: -1, backgroundColor: '#fff' },
});
