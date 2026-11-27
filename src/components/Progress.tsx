import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { colors, radius } from '@/theme';

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Item progress ring with the amber glow behind it. Children sit in the middle. */
export function ProgressRing({ progress, size = 220, children }: { progress: number; size?: number; children?: ReactNode }) {
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="ringGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={colors.accent} stopOpacity={0.22} />
            <Stop offset="0.6" stopColor={colors.accent} stopOpacity={0.05} />
            <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r * 0.78} fill="url(#ringGlow)" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.accent}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamp(progress))}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function ProgressBar({ progress }: { progress: number }) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${clamp(progress) * 100}%` }]} />
    </View>
  );
}

/** One short dash per session item: done, current, upcoming. */
export function ItemSteps({ count, current }: { count: number; current: number }) {
  return (
    <View style={styles.steps}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[styles.step, i < current && { backgroundColor: colors.muted }, i === current && { backgroundColor: colors.accent }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 4, borderRadius: radius.pill, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.accent },
  steps: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  step: { width: 28, height: 4, borderRadius: 2, backgroundColor: colors.track },
});
