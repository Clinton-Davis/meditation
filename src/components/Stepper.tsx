import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, fonts, radius, touch, type } from '@/theme';

import { MinusIcon, PlusIcon } from './Icons';

type Props = {
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  /** Unit after the number, e.g. "min". */
  unit: string;
  /** Text shown instead of the number when value is 0, e.g. "None". */
  zeroLabel?: string;
  label: string;
};

/**
 * Big number with − and + either side. Hold a button to move quickly; tap the number to type one.
 */
export function Stepper({ value, min, max, onChange, unit, zeroLabel, label }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const valueRef = useRef(value);
  const repeat = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const stopRepeat = () => {
    if (repeat.current) clearInterval(repeat.current);
    repeat.current = null;
  };
  useEffect(() => stopRepeat, []);

  const step = (dir: 1 | -1) => {
    const next = Math.min(max, Math.max(min, valueRef.current + dir));
    valueRef.current = next;
    onChange(next);
  };
  const startRepeat = (dir: 1 | -1) => {
    stopRepeat();
    repeat.current = setInterval(() => step(dir), 90);
  };

  const commit = () => {
    if (draft !== null) {
      const n = parseInt(draft, 10);
      onChange(Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : value);
    }
    setDraft(null);
  };

  const showZero = value === 0 && zeroLabel && draft === null;

  return (
    <View style={styles.row}>
      <StepButton label={`Less ${label}`} disabled={value <= min} onPress={() => step(-1)} onLongPress={() => startRepeat(-1)} onPressOut={stopRepeat}>
        <MinusIcon color={value <= min ? colors.border : colors.text} />
      </StepButton>
      <View style={styles.middle}>
        {showZero ? (
          <Pressable onPress={() => setDraft('')} accessibilityLabel={`${label}: ${zeroLabel}. Tap to type a number`}>
            <Text style={styles.number}>{zeroLabel}</Text>
          </Pressable>
        ) : (
          <TextInput
            accessibilityLabel={label}
            style={styles.number}
            value={draft ?? String(value)}
            onFocus={() => setDraft(String(value === 0 ? '' : value))}
            onChangeText={(t) => setDraft(t.replace(/[^0-9]/g, '').slice(0, 3))}
            onBlur={commit}
            onSubmitEditing={commit}
            keyboardType="number-pad"
            selectTextOnFocus
            autoFocus={draft === ''}
            cursorColor={colors.accent}
            selectionColor={colors.accent}
          />
        )}
        <Text style={type.meta}>{showZero ? ' ' : unit}</Text>
      </View>
      <StepButton label={`More ${label}`} disabled={value >= max} onPress={() => step(1)} onLongPress={() => startRepeat(1)} onPressOut={stopRepeat}>
        <PlusIcon color={value >= max ? colors.border : colors.text} />
      </StepButton>
    </View>
  );
}

function StepButton({
  children,
  label,
  disabled,
  onPress,
  onLongPress,
  onPressOut,
}: {
  children: React.ReactNode;
  label: string;
  disabled: boolean;
  onPress: () => void;
  onLongPress: () => void;
  onPressOut: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      onPressOut={onPressOut}
      style={({ pressed }) => [styles.button, pressed && { backgroundColor: colors.surfaceRaised }]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  middle: { alignItems: 'center', flex: 1 },
  number: {
    fontFamily: fonts.display,
    fontSize: 56,
    lineHeight: 64,
    color: colors.text,
    textAlign: 'center',
    minWidth: 120,
    padding: 0,
    fontVariant: ['tabular-nums'],
  },
  button: {
    width: touch.min,
    height: touch.min,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
