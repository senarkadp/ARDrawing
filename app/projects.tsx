import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActionSheetIOS,
  Alert,
  FlatList,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, radius } from '@/components/theme';
import { displayImageFor } from '@/modules/projects';
import {
  deleteProject,
  duplicateProject,
  listProjects,
  renameProject,
  subscribeProjects,
} from '@/services/projectService';
import { Project } from '@/types';

function formatDate(ts: number | null) {
  if (!ts) return 'never';
  return new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function ProjectsScreen() {
  const [projects, setProjects] = useState<Project[] | null>(null);

  const load = useCallback(() => {
    listProjects()
      .then(setProjects)
      .catch(() => setProjects([]));
  }, []);

  useFocusEffect(load);
  useEffect(() => subscribeProjects(load), [load]);

  const open = (p: Project, target: 'draw' | 'edit') =>
    router.push({ pathname: target === 'draw' ? '/ar-drawing' : '/editor', params: { projectId: p.id } });

  const rename = (p: Project) => {
    if (Platform.OS === 'ios') {
      Alert.prompt('Rename project', undefined, (text) => text && renameProject(p.id, text), 'plain-text', p.name);
    }
  };

  const remove = (p: Project) =>
    Alert.alert('Delete project?', `"${p.name}" and its images will be removed from this phone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteProject(p.id) },
    ]);

  const more = (p: Project) => {
    const actions = ['Trace', 'Edit image', 'Rename', 'Duplicate', 'Delete', 'Cancel'];
    const handle = (i: number) => {
      if (i === 0) open(p, 'draw');
      if (i === 1) open(p, 'edit');
      if (i === 2) rename(p);
      if (i === 3) duplicateProject(p.id);
      if (i === 4) remove(p);
    };
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: actions, destructiveButtonIndex: 4, cancelButtonIndex: 5, title: p.name },
        handle,
      );
    } else {
      Alert.alert(p.name, undefined, [
        { text: 'Trace', onPress: () => handle(0) },
        { text: 'Edit image', onPress: () => handle(1) },
        { text: 'Duplicate', onPress: () => handle(3) },
        { text: 'Delete', style: 'destructive', onPress: () => handle(4) },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  };

  if (projects && projects.length === 0) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Ionicons name="albums-outline" size={56} color={colors.textDim} />
        <Text style={styles.emptyTitle}>No projects yet</Text>
        <Text style={styles.emptyBody}>Your photos, edits, and drawing positions are saved here automatically.</Text>
        <Pressable style={styles.newBtn} onPress={() => router.push('/image-picker')}>
          <Text style={styles.newBtnText}>Start a new tracing</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ padding: 12, gap: 10 }}
      data={projects ?? []}
      keyExtractor={(p) => p.id}
      renderItem={({ item: p }) => {
        const img = displayImageFor(p);
        return (
          <Pressable style={styles.row} onPress={() => open(p, p.tracingUri ? 'draw' : 'edit')} onLongPress={() => more(p)}>
            <Image source={{ uri: img.uri }} style={styles.thumb} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.name} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={styles.meta}>
                {p.session.mode === 'anchored' ? 'Anchored AR' : 'Free'} · {Math.round(p.session.opacity * 100)}% opacity ·{' '}
                {p.sessionCount} session{p.sessionCount === 1 ? '' : 's'}
              </Text>
              <Text style={styles.meta}>Last used {formatDate(p.lastOpenedAt ?? p.updatedAt)}</Text>
            </View>
            <Pressable onPress={() => more(p)} hitSlop={10} accessibilityLabel="More actions">
              <Ionicons name="ellipsis-horizontal" size={22} color={colors.textDim} />
            </Pressable>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  emptyTitle: { color: colors.text, fontSize: 20, fontWeight: '700' },
  emptyBody: { color: colors.textDim, textAlign: 'center' },
  newBtn: { marginTop: 10, backgroundColor: colors.accent, paddingHorizontal: 22, paddingVertical: 12, borderRadius: radius.pill },
  newBtnText: { color: '#00131C', fontWeight: '800' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  thumb: { width: 64, height: 64, borderRadius: radius.sm, backgroundColor: '#ddd' },
  name: { color: colors.text, fontSize: 16, fontWeight: '600' },
  meta: { color: colors.textDim, fontSize: 12 },
});
