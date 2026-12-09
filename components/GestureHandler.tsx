import React, { useMemo } from 'react';
import { StyleProp, ViewStyle, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { SharedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { OverlayTransform } from '@/types';

export interface TransformValues {
  tx: SharedValue<number>;
  ty: SharedValue<number>;
  scale: SharedValue<number>;
  rotation: SharedValue<number>;
}

export const MIN_SCALE = 0.1;
export const MAX_SCALE = 12;

/** Shared values that drive the overlay on the UI thread (no React re-renders). */
export function useOverlayTransform(initial: OverlayTransform): TransformValues {
  return {
    tx: useSharedValue(initial.translateX),
    ty: useSharedValue(initial.translateY),
    scale: useSharedValue(initial.scale),
    rotation: useSharedValue(initial.rotation),
  };
}

export function readTransform(v: TransformValues): OverlayTransform {
  return { translateX: v.tx.value, translateY: v.ty.value, scale: v.scale.value, rotation: v.rotation.value };
}

export function animateTo(v: TransformValues, t: OverlayTransform) {
  v.tx.value = withTiming(t.translateX);
  v.ty.value = withTiming(t.translateY);
  v.scale.value = withTiming(t.scale);
  v.rotation.value = withTiming(t.rotation);
}

export function zoomBy(v: TransformValues, factor: number) {
  const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, v.scale.value * factor));
  v.scale.value = withTiming(next, { duration: 160 });
}

interface Props {
  values: TransformValues;
  /** When locked, all gestures are ignored so the image cannot move by accident. */
  locked: boolean;
  /** Called on the JS thread after any gesture ends (used to persist position). */
  onGestureEnd?: (t: OverlayTransform) => void;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Full-screen touch surface for Free positioning mode:
 * drag moves, pinch resizes (around your fingers), two-finger twist rotates,
 * double-tap fits it back to the screen. All work at the same time.
 */
export function GestureHandler({ values, locked, onGestureEnd, style, children }: Props) {
  const { width, height } = useWindowDimensions();

  const gesture = useMemo(() => {
    const report = () => {
      'worklet';
      if (onGestureEnd) {
        scheduleOnRN(onGestureEnd, {
          translateX: values.tx.value,
          translateY: values.ty.value,
          scale: values.scale.value,
          rotation: values.rotation.value,
        });
      }
    };

    // One finger (or two) drags the picture anywhere on screen.
    const pan = Gesture.Pan()
      .enabled(!locked)
      .onChange((e) => {
        values.tx.value += e.changeX;
        values.ty.value += e.changeY;
      })
      .onEnd(report);

    // Pinch resizes around the point between your fingers, so the part you
    // pinch on stays under your fingers while you fit it to the paper.
    const pinch = Gesture.Pinch()
      .enabled(!locked)
      .onChange((e) => {
        const prev = values.scale.value;
        const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, prev * e.scaleChange));
        const r = next / prev;
        const fx = e.focalX - width / 2;
        const fy = e.focalY - height / 2;
        values.tx.value = fx - (fx - values.tx.value) * r;
        values.ty.value = fy - (fy - values.ty.value) * r;
        values.scale.value = next;
      })
      .onEnd(report);

    // Two-finger twist rotates.
    const rotate = Gesture.Rotation()
      .enabled(!locked)
      .onChange((e) => {
        values.rotation.value += e.rotationChange;
      })
      .onEnd(report);

    // Double-tap snaps back to "fit to screen".
    const doubleTap = Gesture.Tap()
      .enabled(!locked)
      .numberOfTaps(2)
      .onEnd(() => {
        values.tx.value = withTiming(0);
        values.ty.value = withTiming(0);
        values.scale.value = withTiming(1);
        values.rotation.value = withTiming(0);
        if (onGestureEnd) {
          scheduleOnRN(onGestureEnd, { translateX: 0, translateY: 0, scale: 1, rotation: 0 });
        }
      });

    return Gesture.Simultaneous(pan, pinch, rotate, doubleTap);
  }, [locked, onGestureEnd, values, width, height]);

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={style} collapsable={false}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}
