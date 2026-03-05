import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ScrollView, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { GradientBackground } from '../../components/GradientBackground';
import { GlassCard } from '../../components/GlassCard';
import type { Session, SessionFace, HSLColor } from '../../types';
import { useSessionHistory } from '../../hooks/useSessionHistory';
import { colors, spacing, typography, borderRadius } from '../../theme';

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

function hslToString(hsl: HSLColor): string {
  return `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s * 100)}%, ${Math.round(hsl.l * 100)}%)`;
}

export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { getSession, getSessionFaces, deleteSession } = useSessionHistory();

  const [session, setSession] = useState<Session | null>(null);
  const [faces, setFaces] = useState<SessionFace[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const [s, f] = await Promise.all([getSession(id), getSessionFaces(id)]);
      setSession(s);
      setFaces(f);
      setLoading(false);
    })();
  }, [id, getSession, getSessionFaces]);

  const handleDelete = () => {
    Alert.alert(
      'Delete Session',
      'Are you sure you want to delete this session?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (id) {
              await deleteSession(id);
              router.back();
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <GradientBackground>
        <View style={styles.center}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </GradientBackground>
    );
  }

  if (!session) {
    return (
      <GradientBackground>
        <View style={styles.center}>
          <Text style={styles.loadingText}>Session not found</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.button}>
            <Text style={styles.buttonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </GradientBackground>
    );
  }

  return (
    <GradientBackground>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.backArrow}>&lsaquo; Back</Text>
          </TouchableOpacity>
        </View>

        {/* Summary */}
        <GlassCard style={styles.summaryCard} variant="light">
          <Text style={styles.countLarge}>{session.uniqueCount}</Text>
          <Text style={styles.countLabel}>
            Unique {session.uniqueCount === 1 ? 'Face' : 'Faces'} Detected
          </Text>
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>
                {formatDuration(session.durationSeconds)}
              </Text>
              <Text style={styles.statLabel}>Duration</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statValue}>
                {new Date(session.date).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })}
              </Text>
              <Text style={styles.statLabel}>Date</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statValue}>
                {new Date(session.date).toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
              <Text style={styles.statLabel}>Time</Text>
            </View>
          </View>
        </GlassCard>

        {/* Faces Grid */}
        {faces.length > 0 && (
          <View style={styles.facesSection}>
            <Text style={styles.sectionTitle}>Detected Faces</Text>
            <View style={styles.facesGrid}>
              {faces.map((face, index) => {
                let garmentColor: HSLColor = { h: 0, s: 0, l: 0.5 };
                try {
                  garmentColor = JSON.parse(face.garmentColor) as HSLColor;
                } catch {}

                return (
                  <GlassCard key={face.id} style={styles.faceCard}>
                    <View style={styles.faceIndex}>
                      <Text style={styles.faceIndexText}>#{index + 1}</Text>
                    </View>
                    <View style={styles.colorRow}>
                      <View
                        style={[
                          styles.colorSwatch,
                          { backgroundColor: hslToString(garmentColor) },
                        ]}
                      />
                      <Text style={styles.colorLabel}>Garment</Text>
                    </View>
                  </GlassCard>
                );
              })}
            </View>
          </View>
        )}

        {/* Resume button */}
        <TouchableOpacity
          onPress={() => router.replace(`/camera?sessionId=${id}`)}
          style={styles.resumeButton}
        >
          <Text style={styles.resumeButtonText}>Resume Session</Text>
        </TouchableOpacity>

        {/* Delete button */}
        <TouchableOpacity onPress={handleDelete} style={styles.deleteButton}>
          <Text style={styles.deleteButtonText}>Delete Session</Text>
        </TouchableOpacity>
      </ScrollView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingTop: 50,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    ...typography.body,
    color: colors.text.secondary,
  },
  header: {
    marginBottom: spacing.lg,
  },
  backArrow: {
    ...typography.subtitle,
    color: colors.accent.secondary,
  },
  summaryCard: {
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  countLarge: {
    fontSize: 72,
    fontWeight: '800',
    color: colors.accent.primary,
    letterSpacing: -2,
  },
  countLabel: {
    ...typography.subtitle,
    color: colors.text.secondary,
    marginTop: -4,
    marginBottom: spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    ...typography.body,
    color: colors.text.primary,
    fontWeight: '600',
  },
  statLabel: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: colors.glass.border,
  },
  facesSection: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typography.subtitle,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  facesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  faceCard: {
    width: '30%',
    padding: spacing.md,
    alignItems: 'center',
  },
  faceIndex: {
    marginBottom: spacing.sm,
  },
  faceIndexText: {
    ...typography.body,
    color: colors.text.primary,
    fontWeight: '600',
  },
  colorRow: {
    alignItems: 'center',
  },
  colorSwatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.glass.borderLight,
    marginBottom: spacing.xs,
  },
  colorLabel: {
    ...typography.caption,
    color: colors.text.tertiary,
  },
  resumeButton: {
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderRadius: borderRadius.md,
    backgroundColor: colors.accent.primary,
    marginBottom: spacing.md,
  },
  resumeButtonText: {
    ...typography.body,
    color: colors.text.primary,
    fontWeight: '600',
  },
  deleteButton: {
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.accent.danger,
  },
  deleteButtonText: {
    ...typography.body,
    color: colors.accent.danger,
  },
  button: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.glass.background,
    borderWidth: 1,
    borderColor: colors.glass.border,
    marginTop: spacing.md,
  },
  buttonText: {
    ...typography.body,
    color: colors.text.primary,
  },
});
