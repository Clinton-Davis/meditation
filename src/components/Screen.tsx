import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { colors, space } from '@/theme';

/** Full-screen page with the warm glow at the top and the standard side gutter. */
export function Screen({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={styles.root}>
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="0%" rx="120%" ry="60%">
            <Stop offset="0" stopColor={colors.bgGlow} />
            <Stop offset="1" stopColor={colors.bg} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#glow)" />
      </Svg>
      <SafeAreaView style={[styles.content, style]}>{children}</SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { flex: 1, paddingHorizontal: space.lg + space.xs, gap: space.lg },
});
