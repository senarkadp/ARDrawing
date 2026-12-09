import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/components/theme';
import { isARKitAvailable, isARKitModuleInstalled } from '@/modules/ar';
import { displayImageFor } from '@/modules/projects';
import { listProjects } from '@/services/projectService';
import { Project } from '@/types';

export default function HomeScreen() {
  const [recent, setRecent] = useState<Project[]>([]);

  useFocusEffect(
    useCallback(() => {
      listProjects()
        .then((all) => setRecent(all.slice(0, 6)))
        .catch(() => setRecent([]));
    }, []),
  );

  const arInstalled = isARKitModuleInstalled();
  const arReady = isARKitAvailable();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Text style={styles.subtitle}>Trace any photo onto real paper using your iPhone camera.</Text>

      <Pressable style={styles.primary} onPress={() => router.push('/image-picker')}>
        <Ionicons name="add-circle" size={28} color="#00131C" />
        <View style={{ flex: 1 }}>
          <Text style={styles.primaryTitle}>New tracing</Text>
          <Text style={styles.primarySub}>Choose from Photos or take a picture</Text>
        </View>
        <Ionicons name="chevron-forward" size={22} color="#00131C" />
      </Pressable>

      <View style={styles.row}>
        <Pressable style={styles.tile} onPress={() => router.push('/projects')}>
          <Ionicons name="albums-outline" size={24} color={colors.accent} />
          <Text style={styles.tileText}>Projects</Text>
        </Pressable>
        <Pressable style={styles.tile} onPress={() => router.push('/settings')}>
          <Ionicons name="settings-outline" size={24} color={colors.accent} />
          <Text style={styles.tileText}>Settings</Text>
        </Pressable>
      </View>

      <View style={[styles.banner, arReady ? styles.bannerOk : styles.bannerWarn]}>
        <Ionicons
          name={arReady ? 'cube' : 'information-circle-outline'}
          size={20}
          color={arReady ? colors.success : colors.warn}
        />
        <Text style={styles.bannerText}>
          {arReady
            ? 'Anchored AR mode is available: the image will stay pinned to your paper.'
            : arInstalled
              ? 'This iPhone does not support ARKit world tracking. Free mode works fine: keep the phone still on a stand.'
              : 'Running in Expo Go: Free mode works now. Anchored AR mode needs the development build (see README).'}
        </Text>
      </View>

      {recent.length > 0 && (
        <>
          <Text style={styles.section}>Recent</Text>
          <View style={styles.grid}>
            {recent.map((p) => {
              const img = displayImageFor(p);
              return (
                <Pressable
                  key={p.id}
                  style={styles.card}
                  onPress={() =>
                    router.push({
                      pathname: p.tracingUri ? '/ar-drawing' : '/editor',
                      params: { projectId: p.id },
                    })
                  }
                >
                  <Image source={{ uri: img.uri }} style={styles.thumb} resizeMode="cover" />
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {p.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      <Text style={styles.section}>How it works</Text>
      {[
        ['image-outline', 'Pick a photo, or take one.'],
        ['color-wand-outline', 'Crop it and turn it into clean lines (edges, threshold, contrast).'],
        ['phone-portrait-outline', 'Prop your phone 20–40 cm above the paper, camera facing down.'],
        ['pencil-outline', 'Line the image up, lock it, and trace while watching the screen.'],
      ].map(([icon, text], i) => (
        <View key={i} style={styles.step}>
          <Ionicons name={icon as 'image-outline'} size={20} color={colors.accent} />
          <Text style={styles.stepText}>{text}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14, paddingBottom: 48 },
  subtitle: { color: colors.textDim, fontSize: 15 },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.accent,
    borderRadius: radius.lg,
    padding: 18,
  },
  primaryTitle: { color: '#00131C', fontSize: 19, fontWeight: '800' },
  primarySub: { color: '#0B3A4D', fontSize: 13, marginTop: 2 },
  row: { flexDirection: 'row', gap: 12 },
  tile: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tileText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  banner: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1 },
  bannerOk: { borderColor: '#2E5E31', backgroundColor: '#132015' },
  bannerWarn: { borderColor: '#5E4A2E', backgroundColor: '#201A13' },
  bannerText: { color: colors.text, flex: 1, fontSize: 13, lineHeight: 18 },
  section: { color: colors.text, fontSize: 18, fontWeight: '700', marginTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { width: '31%', gap: 6 },
  thumb: { width: '100%', aspectRatio: 1, borderRadius: radius.sm, backgroundColor: colors.card },
  cardTitle: { color: colors.textDim, fontSize: 12 },
  step: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  stepText: { color: colors.textDim, fontSize: 14, flex: 1 },
});
