import Constants from 'expo-constants';
import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { OpacitySlider } from '@/components/OpacitySlider';
import { colors, radius } from '@/components/theme';
import { useSettings } from '@/hooks/useSettings';
import { isARKitAvailable, isARKitModuleInstalled } from '@/modules/ar';
import { deleteAllProjects } from '@/services/projectService';
import { PositioningMode } from '@/types';

export default function SettingsScreen() {
  const { settings, update, reset } = useSettings();
  const arInstalled = isARKitModuleInstalled();
  const arSupported = isARKitAvailable();

  const row = (label: string, value: boolean, onChange: (v: boolean) => void, hint?: string) => (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.accent, false: colors.border }} />
    </View>
  );

  const modeChip = (m: PositioningMode, label: string) => (
    <Pressable
      key={m}
      onPress={() => update({ defaultMode: m })}
      style={[styles.chip, settings.defaultMode === m && styles.chipActive]}
    >
      <Text style={[styles.chipText, settings.defaultMode === m && { color: '#00131C' }]}>{label}</Text>
    </Pressable>
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.section}>Drawing</Text>
      <View style={styles.card}>
        <OpacitySlider
          label="Opacity"
          value={settings.defaultOpacity}
          onChange={(v) => update({ defaultOpacity: v })}
        />
        <Text style={styles.hint}>Starting opacity for new projects.</Text>
        <View style={[styles.row, { alignItems: 'flex-start', flexDirection: 'column', gap: 8 }]}>
          <Text style={styles.label}>Default positioning mode</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {modeChip('free', 'Free')}
            {modeChip('anchored', 'Anchored AR')}
          </View>
        </View>
        <OpacitySlider
          label="Grid lines"
          min={2}
          max={8}
          step={1}
          value={settings.gridDivisions}
          onChange={(v) => update({ gridDivisions: Math.round(v) })}
          format={(v) => `${Math.round(v)}×${Math.round(v)}`}
        />
        {row('Keep screen awake', settings.keepScreenAwake, (v) => update({ keepScreenAwake: v }), 'Stops the phone from locking while you trace.')}
        {row('Haptic feedback', settings.hapticsEnabled, (v) => update({ hapticsEnabled: v }))}
        {row('Save screenshots to Photos', settings.saveScreenshotsToPhotos, (v) => update({ saveScreenshotsToPhotos: v }))}
      </View>

      <Text style={styles.section}>AR support</Text>
      <View style={styles.card}>
        <Text style={styles.label}>
          ARKit module: {arInstalled ? 'installed' : 'not in this build (Expo Go)'}
        </Text>
        <Text style={styles.label}>World tracking on this device: {arSupported ? 'yes' : arInstalled ? 'no' : 'unknown'}</Text>
        <Text style={styles.hint}>
          Free mode works everywhere, including Expo Go. Anchored AR mode needs the TraceAR development build and an
          iPhone with ARKit (iPhone 6s or newer).
        </Text>
      </View>

      <Text style={styles.section}>Data</Text>
      <View style={styles.card}>
        <Pressable
          onPress={() =>
            Alert.alert('Reset settings?', undefined, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Reset', onPress: () => reset() },
            ])
          }
          style={styles.btn}
        >
          <Text style={styles.btnText}>Reset settings</Text>
        </Pressable>
        <Pressable
          onPress={() =>
            Alert.alert('Delete all projects?', 'All saved photos, edits and sessions will be removed from this phone.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete all', style: 'destructive', onPress: () => deleteAllProjects() },
            ])
          }
          style={[styles.btn, { borderColor: colors.danger }]}
        >
          <Text style={[styles.btnText, { color: colors.danger }]}>Delete all projects</Text>
        </Pressable>
        <Text style={styles.hint}>Everything is stored only on this phone. Nothing is uploaded.</Text>
      </View>

      <Text style={styles.version}>TraceAR {Constants.expoConfig?.version ?? ''}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 10, paddingBottom: 48 },
  section: { color: colors.textDim, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginTop: 10 },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, gap: 8, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  label: { color: colors.text, fontSize: 15 },
  hint: { color: colors.textDim, fontSize: 12, lineHeight: 17 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.cardAlt },
  chipActive: { backgroundColor: colors.accent },
  chipText: { color: colors.text, fontWeight: '600' },
  btn: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' },
  btnText: { color: colors.text, fontWeight: '600' },
  version: { color: colors.textDim, textAlign: 'center', marginTop: 20, fontSize: 12 },
});
