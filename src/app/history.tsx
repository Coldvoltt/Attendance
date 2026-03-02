import React, { useCallback } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, FlatList } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { GradientBackground } from '../components/GradientBackground';
import { GlassCard } from '../components/GlassCard';
import { SessionCard } from '../components/SessionCard';
import { useSessionHistory } from '../hooks/useSessionHistory';
import { colors, spacing, typography } from '../theme';

export default function HistoryScreen() {
  const router = useRouter();
  const { sessions, loading, refresh } = useSessionHistory();

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  return (
    <GradientBackground>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.backArrow}>&lsaquo; Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>All Sessions</Text>
        </View>

        {loading ? (
          <GlassCard style={styles.emptyCard}>
            <Text style={styles.emptyText}>Loading...</Text>
          </GlassCard>
        ) : sessions.length === 0 ? (
          <GlassCard style={styles.emptyCard}>
            <Text style={styles.emptyText}>No sessions yet</Text>
          </GlassCard>
        ) : (
          <FlatList
            data={sessions}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <SessionCard
                session={item}
                onPress={() => router.push(`/session/${item.id}`)}
              />
            )}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 50,
    paddingHorizontal: spacing.lg,
  },
  header: {
    marginBottom: spacing.lg,
  },
  backArrow: {
    ...typography.subtitle,
    color: colors.accent.secondary,
    marginBottom: spacing.sm,
  },
  title: {
    ...typography.title,
    color: colors.text.primary,
  },
  list: {
    paddingBottom: spacing.xxl,
  },
  emptyCard: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  emptyText: {
    ...typography.body,
    color: colors.text.secondary,
  },
});
