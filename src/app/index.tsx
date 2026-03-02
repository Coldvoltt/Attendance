import React, { useCallback } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, FlatList } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { GradientBackground } from '../components/GradientBackground';
import { GlassCard } from '../components/GlassCard';
import { SessionCard } from '../components/SessionCard';
import { useSessionHistory } from '../hooks/useSessionHistory';
import { colors, spacing, typography, borderRadius, shadows } from '../theme';

export default function HomeScreen() {
  const router = useRouter();
  const { sessions, loading, refresh } = useSessionHistory();

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  const recentSessions = sessions.slice(0, 5);

  return (
    <GradientBackground>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Attendance</Text>
          <Text style={styles.subtitle}>Face Counter</Text>
        </View>

        <TouchableOpacity
          style={styles.startButton}
          onPress={() => router.push('/camera')}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={[...colors.accent.gradient]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.startButtonGradient}
          >
            <Text style={styles.startButtonText}>Start Session</Text>
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.historySection}>
          <View style={styles.historyHeader}>
            <Text style={styles.historyTitle}>Recent Sessions</Text>
            {sessions.length > 5 && (
              <TouchableOpacity onPress={() => router.push('/history')}>
                <Text style={styles.seeAll}>See All</Text>
              </TouchableOpacity>
            )}
          </View>

          {loading ? (
            <GlassCard style={styles.emptyCard}>
              <Text style={styles.emptyText}>Loading...</Text>
            </GlassCard>
          ) : recentSessions.length === 0 ? (
            <GlassCard style={styles.emptyCard}>
              <Text style={styles.emptyText}>No sessions yet</Text>
              <Text style={styles.emptySubtext}>
                Start a session to count unique faces
              </Text>
            </GlassCard>
          ) : (
            <FlatList
              data={recentSessions}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <SessionCard
                  session={item}
                  onPress={() => router.push(`/session/${item.id}`)}
                />
              )}
              scrollEnabled={false}
            />
          )}
        </View>
      </View>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 60,
    paddingHorizontal: spacing.lg,
  },
  header: {
    marginBottom: spacing.xxl,
  },
  title: {
    ...typography.largeTitle,
    color: colors.text.primary,
  },
  subtitle: {
    ...typography.subtitle,
    color: colors.text.secondary,
    marginTop: -4,
  },
  startButton: {
    marginBottom: spacing.xxl,
    borderRadius: borderRadius.xl,
    ...shadows.glow,
  },
  startButtonGradient: {
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.xl,
    alignItems: 'center',
  },
  startButtonText: {
    ...typography.subtitle,
    color: colors.text.primary,
  },
  historySection: {
    flex: 1,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  historyTitle: {
    ...typography.subtitle,
    color: colors.text.primary,
  },
  seeAll: {
    ...typography.body,
    color: colors.accent.secondary,
  },
  emptyCard: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  emptyText: {
    ...typography.body,
    color: colors.text.secondary,
  },
  emptySubtext: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: spacing.xs,
  },
});
