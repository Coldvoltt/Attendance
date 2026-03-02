import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
} from 'react-native-reanimated';
import { colors, typography } from '../theme';

interface Props {
  count: number;
}

export function CounterDisplay({ count }: Props) {
  const scale = useSharedValue(1);

  useEffect(() => {
    if (count > 0) {
      scale.value = withSequence(
        withSpring(1.15, { damping: 4, stiffness: 300 }),
        withSpring(1, { damping: 8, stiffness: 200 })
      );
    }
  }, [count, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <View style={styles.container}>
      <Animated.Text style={[styles.count, animatedStyle]}>
        {count}
      </Animated.Text>
      <Animated.Text style={styles.label}>
        {count === 1 ? 'unique face' : 'unique faces'}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    ...typography.counter,
    color: colors.text.primary,
    textShadowColor: colors.accent.primary,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 30,
  },
  label: {
    ...typography.body,
    color: colors.text.secondary,
    marginTop: -8,
  },
});
