// Length and bell settings, used by the Timer tab and when adding a timer to a session (PRD T1).
import { StyleSheet, Text, View } from 'react-native';

import {
  TIMER_MAX,
  TIMER_MIN,
  maxInterval,
  middleBellCount,
  normalizeTimer,
  type TimerSettings,
} from '@/playback/timer';
import { colors, radius, space, type } from '@/theme';

import { Chips } from './Chips';
import { Stepper } from './Stepper';

const LENGTHS = [5, 10, 15, 20, 30, 45, 60];
const INTERVALS = [0, 1, 2, 5, 10, 15];

export function bellSummary(s: TimerSettings) {
  const middle = middleBellCount(s);
  if (middle === 0) return 'A bell at the start and at the end.';
  return `A bell at the start, ${middle} in between, and one at the end.`;
}

export function TimerForm({ value, onChange }: { value: TimerSettings; onChange: (s: TimerSettings) => void }) {
  const update = (next: Partial<TimerSettings>) => {
    const merged = { ...value, ...next };
    // Shortening the timer keeps the bell spacing if it still fits.
    onChange(
      normalizeTimer({
        minutes: merged.minutes,
        intervalMinutes: Math.min(merged.intervalMinutes, maxInterval(merged.minutes)),
      }),
    );
  };
  const max = maxInterval(value.minutes);

  return (
    <>
      <View style={styles.card}>
        <Text style={type.eyebrow}>Length</Text>
        <Stepper
          label="length in minutes"
          value={value.minutes}
          min={TIMER_MIN}
          max={TIMER_MAX}
          unit={value.minutes === 1 ? 'minute' : 'minutes'}
          onChange={(minutes) => update({ minutes })}
        />
        <Chips options={LENGTHS} value={value.minutes} format={(m) => String(m)} onChange={(minutes) => update({ minutes })} />
      </View>

      <View style={styles.card}>
        <Text style={type.eyebrow}>Bells in between</Text>
        {max === 0 ? (
          <Text style={[type.body, styles.note]}>A 1 minute timer has just the start and end bells.</Text>
        ) : (
          <>
            <Stepper
              label="minutes between bells"
              value={value.intervalMinutes}
              min={0}
              max={max}
              zeroLabel="None"
              unit={value.intervalMinutes === 1 ? 'every minute' : `every ${value.intervalMinutes} minutes`}
              onChange={(intervalMinutes) => update({ intervalMinutes })}
            />
            <Chips
              options={INTERVALS.filter((i) => i <= max)}
              value={value.intervalMinutes}
              format={(i) => (i === 0 ? 'None' : `${i}`)}
              onChange={(intervalMinutes) => update({ intervalMinutes })}
            />
          </>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: space.lg, gap: space.lg },
  note: { textAlign: 'center' },
});
