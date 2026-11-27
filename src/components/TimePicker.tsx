// Hour and minute with up/down arrows either side. Hold an arrow to move fast; tap a number to type.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, fonts, radius, space, touch } from '@/theme';

import { ChevronDownIcon, ChevronUpIcon } from './Icons';

type Props = { hour: number; minute: number; onChange: (hour: number, minute: number) => void };

export function TimePicker({ hour, minute, onChange }: Props) {
  return (
    <View style={styles.row}>
      <Column label="hour" value={hour} max={23} onChange={(h) => onChange(h, minute)} />
      <Text style={styles.colon}>:</Text>
      <Column label="minute" value={minute} max={59} onChange={(m) => onChange(hour, m)} />
    </View>
  );
}

function Column({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (n: number) => void }) {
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

  // Wraps around: 23 -> 00, 59 -> 00.
  const step = (dir: 1 | -1) => {
    const next = (valueRef.current + dir + max + 1) % (max + 1);
    valueRef.current = next;
    onChange(next);
  };

  const commit = () => {
    if (draft !== null) {
      const n = parseInt(draft, 10);
      if (Number.isFinite(n)) onChange(Math.min(max, Math.max(0, n)));
    }
    setDraft(null);
  };

  const arrow = (dir: 1 | -1) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${dir === 1 ? 'Later' : 'Earlier'} ${label}`}
      onPress={() => step(dir)}
      onLongPress={() => {
        stopRepeat();
        repeat.current = setInterval(() => step(dir), 90);
      }}
      delayLongPress={350}
      onPressOut={stopRepeat}
      style={({ pressed }) => [styles.arrow, pressed && { backgroundColor: colors.surfaceRaised }]}
    >
      {dir === 1 ? <ChevronUpIcon size={28} color={colors.text} /> : <ChevronDownIcon size={28} color={colors.text} />}
    </Pressable>
  );

  return (
    <View style={styles.column}>
      {arrow(1)}
      <TextInput
        accessibilityLabel={label}
        style={styles.number}
        value={draft ?? String(value).padStart(2, '0')}
        onFocus={() => setDraft('')}
        onChangeText={(t) => setDraft(t.replace(/[^0-9]/g, '').slice(0, 2))}
        onBlur={commit}
        onSubmitEditing={commit}
        keyboardType="number-pad"
        cursorColor={colors.accent}
        selectionColor={colors.accent}
      />
      {arrow(-1)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  column: { alignItems: 'center', gap: space.xs },
  colon: { fontFamily: fonts.display, fontSize: 64, lineHeight: 76, color: colors.muted, marginTop: -8 },
  number: {
    fontFamily: fonts.display,
    fontSize: 72,
    lineHeight: 84,
    color: colors.text,
    textAlign: 'center',
    minWidth: 110,
    padding: 0,
    fontVariant: ['tabular-nums'],
  },
  arrow: {
    width: touch.min + 16,
    height: touch.min - 8,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
