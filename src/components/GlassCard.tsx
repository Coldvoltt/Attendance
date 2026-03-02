import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { colors, borderRadius, shadows } from '../theme';

interface Props {
  children: React.ReactNode;
  style?: ViewStyle;
  variant?: 'default' | 'light';
}

export function GlassCard({ children, style, variant = 'default' }: Props) {
  const isLight = variant === 'light';

  return (
    <View
      style={[
        styles.card,
        isLight && styles.cardLight,
        shadows.glass,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.glass.background,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.glass.border,
    overflow: 'hidden',
  },
  cardLight: {
    backgroundColor: colors.glass.backgroundLight,
    borderColor: colors.glass.borderLight,
  },
});
