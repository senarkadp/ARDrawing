import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PositioningMode } from '@/types';

import { OpacitySlider } from './OpacitySlider';
import { colors, radius } from './theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export interface DrawingControlsProps {
  mode: PositioningMode;
  onModeChange: (m: PositioningMode) => void;
  anchoredAvailable: boolean;
  opacity: number;
  onOpacityChange: (v: number) => void;
  onOpacityCommit: (v: number) => void;
  locked: boolean;
  onToggleLock: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  mirrored: boolean;
  onToggleMirror: () => void;
  torch: boolean;
  onToggleTorch: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onScreenshot: () => void;
  onHideUI: () => void;
  onBack: () => void;
  onEdit: () => void;
  /** Extra content for the bottom panel (e.g. AR placement button). */
  bottomExtra?: React.ReactNode;
  /** Status line under the mode switch (e.g. ARKit tracking message). */
  statusText?: string;
  busy?: boolean;
}

function RoundButton({
  icon,
  label,
  active,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  active?: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active, disabled: !!disabled }}
      hitSlop={6}
      style={({ pressed }) => [
        styles.round,
        active && styles.roundActive,
        pressed && { opacity: 0.6 },
        disabled && { opacity: 0.35 },
      ]}
    >
      <Ionicons name={icon} size={21} color={active ? '#00131C' : colors.text} />
      <Text style={[styles.roundLabel, active && { color: '#00131C' }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Minimal floating controls for the tracing screen: a slim top bar, one
 * column of tools on the right edge, and the opacity slider at the bottom.
 * The middle of the screen stays clear for drawing.
 */
export function DrawingControls(p: DrawingControlsProps) {
  const insets = useSafeAreaInsets();

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {/* Top bar */}
      <View pointerEvents="box-none" style={[styles.top, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={p.onBack} style={styles.iconBtn} accessibilityLabel="Back" hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>

        <View style={styles.segment}>
          <Pressable
            onPress={() => p.onModeChange('free')}
            style={[styles.segBtn, p.mode === 'free' && styles.segActive]}
            accessibilityLabel="Free positioning mode"
          >
            <Ionicons name="hand-left-outline" size={15} color={p.mode === 'free' ? '#00131C' : colors.text} />
            <Text style={[styles.segText, p.mode === 'free' && styles.segTextActive]}>Free</Text>
          </Pressable>
          <Pressable
            onPress={() => p.onModeChange('anchored')}
            style={[styles.segBtn, p.mode === 'anchored' && styles.segActive]}
            accessibilityLabel="Anchored AR mode"
          >
            <Ionicons name="cube-outline" size={15} color={p.mode === 'anchored' ? '#00131C' : colors.text} />
            <Text style={[styles.segText, p.mode === 'anchored' && styles.segTextActive]}>
              Anchored AR{p.anchoredAvailable ? '' : ' *'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.topRight}>
          <Pressable onPress={p.onEdit} style={styles.iconBtn} accessibilityLabel="Edit image" hitSlop={8}>
            <Ionicons name="color-wand-outline" size={22} color={colors.text} />
          </Pressable>
          <Pressable onPress={p.onHideUI} style={styles.iconBtn} accessibilityLabel="Hide controls" hitSlop={8}>
            <Ionicons name="eye-off-outline" size={22} color={colors.text} />
          </Pressable>
        </View>
      </View>

      <View pointerEvents="none" style={styles.statusWrap}>
        <View style={[styles.modeBadge, p.mode === 'anchored' ? styles.badgeAR : styles.badgeFree]}>
          <Text style={styles.modeBadgeText}>
            {p.mode === 'anchored'
              ? 'ANCHORED · image is pinned to the paper in 3D'
              : 'FREE · image is fixed to the screen, keep the phone still'}
          </Text>
        </View>
        {p.statusText ? <Text style={styles.statusText}>{p.statusText}</Text> : null}
      </View>

      {/* Right tool column */}
      <View style={[styles.side, { top: insets.top + 118 }]}>
        <RoundButton icon={p.locked ? 'lock-closed' : 'lock-open-outline'} label={p.locked ? 'Locked' : 'Lock'} active={p.locked} onPress={p.onToggleLock} />
        <RoundButton icon="add" label="Zoom" onPress={p.onZoomIn} disabled={p.locked} />
        <RoundButton icon="remove" label="Zoom" onPress={p.onZoomOut} disabled={p.locked} />
        <RoundButton icon="grid-outline" label="Grid" active={p.showGrid} onPress={p.onToggleGrid} />
        <RoundButton icon="swap-horizontal" label="Mirror" active={p.mirrored} onPress={p.onToggleMirror} />
        <RoundButton icon={p.torch ? 'flashlight' : 'flashlight-outline'} label="Light" active={p.torch} onPress={p.onToggleTorch} />
        <RoundButton icon="refresh" label="Reset" onPress={p.onReset} disabled={p.locked} />
        <RoundButton icon="camera-outline" label="Shot" onPress={p.onScreenshot} disabled={p.busy} />
      </View>

      {/* Bottom panel */}
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 8 }]}>
        {p.bottomExtra}
        <OpacitySlider value={p.opacity} onChange={p.onOpacityChange} onSlidingComplete={p.onOpacityCommit} compact />
      </View>
    </View>
  );
}

/** Tiny button left on screen when the UI is hidden. */
export function ShowUIButton({ onPress }: { onPress: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel="Show controls"
      style={[styles.showUi, { top: insets.top + 8 }]}
      hitSlop={12}
    >
      <Ionicons name="eye-outline" size={20} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  topRight: { flexDirection: 'row', gap: 6 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.overlayBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.overlayBg,
    borderRadius: radius.pill,
    padding: 3,
  },
  segBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  segActive: { backgroundColor: colors.accent },
  segText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  segTextActive: { color: '#00131C' },
  statusWrap: { position: 'absolute', top: 100, left: 12, right: 12, alignItems: 'center', gap: 6 },
  modeBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  badgeFree: { backgroundColor: 'rgba(255,183,77,0.85)' },
  badgeAR: { backgroundColor: 'rgba(102,187,106,0.9)' },
  modeBadgeText: { color: '#111', fontSize: 11, fontWeight: '700' },
  statusText: {
    color: colors.text,
    fontSize: 13,
    backgroundColor: colors.overlayBg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    overflow: 'hidden',
    textAlign: 'center',
  },
  side: { position: 'absolute', right: 8, gap: 8, alignItems: 'center' },
  round: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.overlayBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundActive: { backgroundColor: colors.accent },
  roundLabel: { color: colors.text, fontSize: 9, marginTop: 1, fontWeight: '600' },
  bottom: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 0,
    backgroundColor: colors.overlayBg,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingTop: 8,
    gap: 6,
  },
  showUi: {
    position: 'absolute',
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
