import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { GlassCard } from './GlassCard';
import type { Session } from '../types';
import { colors, spacing, typography } from '../theme';

interface Props {
  session: Session;
  onPress: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SessionCard({ session, onPress }: Props) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <GlassCard style={styles.card}>
        <View style={styles.row}>
          <View style={styles.countContainer}>
            <Text style={styles.countText}>{session.uniqueCount}</Text>
            <Text style={styles.countLabel}>faces</Text>
          </View>
          <View style={styles.details}>
            <Text style={styles.date}>{formatDate(session.date)}</Text>
            <Text style={styles.duration}>
              Duration: {formatDuration(session.durationSeconds)}
            </Text>
          </View>
          <Text style={styles.chevron}>&rsaquo;</Text>
        </View>
      </GlassCard>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countContainer: {
    width: 64,
    alignItems: 'center',
    marginRight: spacing.md,
  },
  countText: {
    ...typography.title,
    color: colors.accent.primary,
  },
  countLabel: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: -2,
  },
  details: {
    flex: 1,
  },
  date: {
    ...typography.body,
    color: colors.text.primary,
  },
  duration: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
  },
  chevron: {
    fontSize: 28,
    color: colors.text.tertiary,
    marginLeft: spacing.sm,
  },
});
