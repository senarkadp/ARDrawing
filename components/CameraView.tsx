import { CameraView as ExpoCameraView } from 'expo-camera';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { openAppSettings } from '@/modules/camera';
import type { useCamera } from '@/hooks/useCamera';

import { colors, radius } from './theme';

interface Props {
  camera: ReturnType<typeof useCamera>;
}

/**
 * Live back-camera background for Free positioning mode.
 * Shows a permission prompt in place of the feed when needed.
 */
export function CameraView({ camera }: Props) {
  if (!camera.permission) {
    return <View style={styles.fill} />;
  }

  if (!camera.granted) {
    return (
      <View style={[styles.fill, styles.center]}>
        <Text style={styles.title}>Camera access needed</Text>
        <Text style={styles.body}>
          TraceAR shows your picture on top of the live camera so you can trace it onto paper.
        </Text>
        <Pressable
          style={styles.button}
          onPress={() => (camera.canAskAgain ? camera.requestPermission() : openAppSettings())}
        >
          <Text style={styles.buttonText}>{camera.canAskAgain ? 'Allow camera' : 'Open Settings'}</Text>
        </Pressable>
      </View>
    );
  }

  if (!camera.active) {
    // Screen not focused or app in background: release the camera.
    return <View style={styles.fill} />;
  }

  return (
    <View style={styles.fill}>
      <ExpoCameraView
        key={camera.mountKey}
        ref={camera.ref}
        style={styles.fill}
        facing="back"
        active
        enableTorch={camera.ready && camera.torch}
        animateShutter={false}
        onCameraReady={camera.onCameraReady}
        onMountError={camera.onMountError}
      />
      {!camera.ready ? (
        <View style={[styles.fill, styles.center, { backgroundColor: 'transparent' }]} pointerEvents="box-none">
          {camera.failed ? (
            <>
              <Text style={styles.body}>The camera didn't start.</Text>
              <Pressable style={styles.button} onPress={camera.restart}>
                <Text style={styles.buttonText}>Restart camera</Text>
              </Pressable>
            </>
          ) : (
            <ActivityIndicator color={colors.accent} />
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  title: { color: colors.text, fontSize: 20, fontWeight: '700', marginBottom: 8 },
  body: { color: colors.textDim, fontSize: 15, textAlign: 'center', marginBottom: 20 },
  button: { backgroundColor: colors.accent, paddingHorizontal: 22, paddingVertical: 12, borderRadius: radius.pill },
  buttonText: { color: '#00131C', fontWeight: '700', fontSize: 16 },
});
