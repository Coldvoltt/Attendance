import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { GradientBackground } from '../components/GradientBackground';
import { initDB } from '../services/SessionService';
import { loadModel, getModelError } from '../services/EmbeddingService';
import { colors, typography, spacing } from '../theme';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modelWarning, setModelWarning] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      try {
        await initDB();
      } catch (e) {
        console.error('DB init error:', e);
        setError(e instanceof Error ? e.message : 'Failed to initialize database');
        return;
      }

      try {
        await loadModel();
      } catch (e) {
        console.warn('ONNX model load failed (app will work without face embedding):', e);
        setModelWarning(e instanceof Error ? e.message : 'ONNX model unavailable');
      }

      setReady(true);
    }
    init();
  }, []);

  if (error) {
    return (
      <GradientBackground>
        <View style={styles.center}>
          <Text style={styles.errorText}>Initialization Error</Text>
          <Text style={styles.errorDetail}>{error}</Text>
        </View>
        <StatusBar style="light" />
      </GradientBackground>
    );
  }

  if (!ready) {
    return (
      <GradientBackground>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent.primary} />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
        <StatusBar style="light" />
      </GradientBackground>
    );
  }

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background.primary },
          animation: 'slide_from_right',
        }}
      />
      <StatusBar style="light" />
    </>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    ...typography.body,
    color: colors.text.secondary,
    marginTop: spacing.md,
  },
  errorText: {
    ...typography.title,
    color: colors.accent.danger,
    marginBottom: spacing.sm,
  },
  errorDetail: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
  },
});
