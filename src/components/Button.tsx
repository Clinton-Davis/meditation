import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { colors, glow, radius, space, touch, type } from '@/theme';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  style?: StyleProp<ViewStyle>;
  /** Bigger label, for the one button on a screen (alarm). */
  large?: boolean;
};

/** Text button. Primary is filled amber; secondary and danger are outlined. */
export function Button({ label, onPress, variant = 'secondary', style, large }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.base, styles[variant], pressed && styles.pressed, style]}
    >
      <Text style={[type.label, variant === 'primary' && { color: colors.onAccent }, variant === 'danger' && { color: colors.danger }, styles.text, large && { fontSize: 24, lineHeight: 30 }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Round icon button. `size="primary"` is the big play/pause control. */
export function IconButton({
  icon,
  onPress,
  label,
  size = 'normal',
}: {
  icon: ReactNode;
  onPress: () => void;
  label: string;
  size?: 'normal' | 'primary' | 'row';
}) {
  const d = size === 'primary' ? touch.primary : size === 'row' ? 48 : touch.min;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={size === 'row' ? 8 : 0}
      style={({ pressed }) => [
        styles.icon,
        { width: d, height: d },
        size !== 'normal' && styles.iconFilled,
        size === 'primary' && { boxShadow: glow.strong },
        size === 'row' && { boxShadow: glow.soft },
        pressed && styles.pressed,
      ]}
    >
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touch.min,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: colors.accent, boxShadow: glow.soft },
  secondary: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  danger: { borderWidth: 1, borderColor: colors.border },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  text: { textAlign: 'center' },
  icon: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  iconFilled: { backgroundColor: colors.accent },
});
