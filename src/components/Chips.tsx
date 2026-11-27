import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, type } from '@/theme';

/** Quick-pick row: one chip per option, the matching one highlighted. */
export function Chips<T extends number>({
  options,
  value,
  onChange,
  format,
}: {
  options: T[];
  value: number;
  onChange: (v: T) => void;
  format: (v: T) => string;
}) {
  return (
    <View style={styles.row}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable
            key={o}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o)}
            style={({ pressed }) => [styles.chip, on && styles.on, pressed && { opacity: 0.75 }]}
          >
            <Text style={[type.label, { fontSize: 14 }, on && { color: colors.onAccent }]}>{format(o)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' },
  chip: {
    minHeight: 40,
    minWidth: 52,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: { backgroundColor: colors.accent, borderColor: colors.accent },
});
