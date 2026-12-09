import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius } from '@/components/theme';
import { openAppSettings } from '@/modules/camera';
import { defaultProjectName } from '@/modules/projects';
import { PermissionDeniedError, captureWithCamera, pickFromLibrary } from '@/services/imageService';
import { createProject } from '@/services/projectService';
import { ImageInfo } from '@/types';

export default function ImagePickerScreen() {
  const insets = useSafeAreaInsets();
  const [picked, setPicked] = useState<ImageInfo | null>(null);
  const [name, setName] = useState(defaultProjectName());
  const [busy, setBusy] = useState<string | null>(null);

  const handleError = (e: unknown) => {
    if (e instanceof PermissionDeniedError) {
      Alert.alert(
        e.kind === 'camera' ? 'Camera access is off' : 'Photo access is off',
        'You can turn it on in the Settings app.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open Settings', onPress: openAppSettings },
        ],
      );
    } else {
      Alert.alert('Something went wrong', e instanceof Error ? e.message : String(e));
    }
  };

  const choose = async (source: 'library' | 'camera') => {
    try {
      setBusy(source === 'library' ? 'Opening Photos…' : 'Opening camera…');
      const img = source === 'library' ? await pickFromLibrary() : await captureWithCamera();
      if (img) setPicked(img);
    } catch (e) {
      handleError(e);
    } finally {
      setBusy(null);
    }
  };

  const proceed = async () => {
    if (!picked) return;
    try {
      setBusy('Saving photo…');
      const project = await createProject(picked, name);
      router.replace({ pathname: '/editor', params: { projectId: project.id } });
    } catch (e) {
      handleError(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + 12 }]}>
      <View style={styles.preview}>
        {picked ? (
          <Image source={{ uri: picked.uri }} style={styles.image} resizeMode="contain" />
        ) : (
          <View style={styles.empty}>
            <Ionicons name="image-outline" size={64} color={colors.textDim} />
            <Text style={styles.emptyText}>Pick a photo to trace</Text>
            <Text style={styles.emptyHint}>JPEG, PNG and HEIC photos from your library all work.</Text>
          </View>
        )}
        {busy ? (
          <View style={styles.busy}>
            <ActivityIndicator color={colors.accent} size="large" />
            <Text style={styles.busyText}>{busy}</Text>
          </View>
        ) : null}
      </View>

      {picked ? (
        <Text style={styles.meta}>
          {picked.width} × {picked.height} px
        </Text>
      ) : null}

      <View style={styles.buttons}>
        <Pressable style={styles.btn} onPress={() => choose('library')} disabled={!!busy}>
          <Ionicons name="images-outline" size={22} color={colors.text} />
          <Text style={styles.btnText}>{picked ? 'Choose another' : 'Photos'}</Text>
        </Pressable>
        <Pressable style={styles.btn} onPress={() => choose('camera')} disabled={!!busy}>
          <Ionicons name="camera-outline" size={22} color={colors.text} />
          <Text style={styles.btnText}>{picked ? 'Retake' : 'Take photo'}</Text>
        </Pressable>
      </View>

      {picked ? (
        <>
          <TextInput
            value={name}
            onChangeText={setName}
            style={styles.input}
            placeholder="Project name"
            placeholderTextColor={colors.textDim}
            returnKeyType="done"
          />
          <Pressable style={styles.next} onPress={proceed} disabled={!!busy}>
            <Text style={styles.nextText}>Continue to editing</Text>
            <Ionicons name="arrow-forward" size={20} color="#00131C" />
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: 16, gap: 12 },
  preview: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  image: { flex: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  emptyText: { color: colors.text, fontSize: 18, fontWeight: '600' },
  emptyHint: { color: colors.textDim, fontSize: 13, textAlign: 'center' },
  busy: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  busyText: { color: colors.text },
  meta: { color: colors.textDim, textAlign: 'center', fontSize: 12 },
  buttons: { flexDirection: 'row', gap: 12 },
  btn: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardAlt,
    paddingVertical: 14,
    borderRadius: radius.md,
  },
  btnText: { color: colors.text, fontWeight: '600', fontSize: 15 },
  input: {
    backgroundColor: colors.card,
    color: colors.text,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    borderWidth: 1,
    borderColor: colors.border,
  },
  next: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    paddingVertical: 16,
    borderRadius: radius.md,
  },
  nextText: { color: '#00131C', fontWeight: '800', fontSize: 16 },
});
