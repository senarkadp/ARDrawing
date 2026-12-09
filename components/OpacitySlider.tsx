import Slider from '@react-native-community/slider';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from './theme';

interface Props {
  value: number;
  onChange: (v: number) => void;
  onSlidingStart?: () => void;
  onSlidingComplete?: (v: number) => void;
  label?: string;
  min?: number;
  max?: number;
  step?: number;
  /** Formats the value badge. Defaults to a percentage. */
  format?: (v: number) => string;
  compact?: boolean;
}

/** Labeled slider used for opacity and every numeric adjustment. */
export function OpacitySlider({
  value,
  onChange,
  onSlidingStart,
  onSlidingComplete,
  label = 'Opacity',
  min = 0.05,
  max = 1,
  step = 0,
  format = (v) => `${Math.round(v * 100)}%`,
  compact = false,
}: Props) {
  return (
    <View style={[styles.row, compact && styles.compact]}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <Slider
        style={styles.slider}
        minimumValue={min}
        maximumValue={max}
        step={step}
        value={value}
        onValueChange={onChange}
        onSlidingStart={onSlidingStart}
        onSlidingComplete={onSlidingComplete}
        minimumTrackTintColor={colors.accent}
        maximumTrackTintColor="rgba(255,255,255,0.25)"
        thumbTintColor="#fff"
        accessibilityLabel={label}
      />
      <Text style={styles.value}>{format(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  compact: { paddingVertical: 0 },
  label: { color: colors.text, width: 84, fontSize: 14, fontWeight: '600' },
  slider: { flex: 1, height: 36 },
  value: { color: colors.textDim, width: 48, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
