// New or existing alarm: time, repeat days, which session it starts. Test ring and delete.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { BackIcon } from '@/components/Icons';
import { Screen } from '@/components/Screen';
import { TimePicker } from '@/components/TimePicker';
import {
  DAY_LETTERS,
  DAY_NAMES,
  EVERY_DAY,
  WEEKDAYS,
  WEEKENDS,
  daysLabel,
  hasDay,
  nextRing,
  toggleDay,
  untilLabel,
} from '@/alarms/schedule';
import { alarmUrl, createAlarm, deleteAlarm, getAlarm, updateAlarm, type AlarmInput } from '@/db/alarms';
import { listSessions } from '@/db/sessions';
import { useDb } from '@/db/store';
import { fmtLength } from '@/format';
import { colors, radius, space, type } from '@/theme';

import { alarmsAvailable, ringIn } from '../../modules/stillora-alarm';

const TEST_SECONDS = 30;

export default function AlarmEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const sessions = useDb(listSessions);
  const [form, setForm] = useState<AlarmInput>(() => {
    const a = id ? getAlarm(id) : null;
    return a
      ? { hour: a.hour, minute: a.minute, days: a.days, sessionId: a.sessionId }
      : { hour: 6, minute: 30, days: WEEKDAYS, sessionId: sessions[0]?.id ?? null };
  });
  const set = (patch: Partial<AlarmInput>) => setForm((f) => ({ ...f, ...patch }));

  const next = nextRing(form.hour, form.minute, form.days, new Date());
  const problem = form.days === 0 ? 'Pick at least one day.' : !form.sessionId ? 'Pick a session to start.' : null;

  const save = () => {
    const savedId = id ?? createAlarm(form);
    if (id) updateAlarm(id, form);
    return savedId;
  };

  const test = () => {
    const savedId = save();
    const name = sessions.find((s) => s.id === form.sessionId)?.name ?? 'Stillora';
    ringIn(TEST_SECONDS, { id: savedId, url: alarmUrl(savedId), title: name });
    Alert.alert('Test alarm set', `It will ring in ${TEST_SECONDS} seconds. Lock your phone now to see how it wakes you.`);
    if (!id) router.replace({ pathname: '/alarm-edit', params: { id: savedId } });
  };

  return (
    <Screen>
      <View style={styles.top}>
        <Pressable onPress={() => router.back()} hitSlop={16} accessibilityRole="button" accessibilityLabel="Back">
          <BackIcon size={28} />
        </Pressable>
        <Text style={type.eyebrow}>{id ? 'Edit alarm' : 'New alarm'}</Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <TimePicker hour={form.hour} minute={form.minute} onChange={(hour, minute) => set({ hour, minute })} />
          <Text style={[type.meta, styles.center]}>{next ? `Rings ${untilLabel(next, new Date())}` : ' '}</Text>
        </View>

        <View style={styles.card}>
          <Text style={type.eyebrow}>Repeat · {daysLabel(form.days)}</Text>
          <View style={styles.days}>
            {DAY_LETTERS.map((letter, i) => {
              const on = hasDay(form.days, i);
              return (
                <Pressable
                  key={i}
                  onPress={() => set({ days: toggleDay(form.days, i) })}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={DAY_NAMES[i]}
                  style={[styles.day, on && styles.dayOn]}
                >
                  <Text style={[type.label, on && { color: colors.onAccent }]}>{letter}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.presets}>
            {[
              ['Weekdays', WEEKDAYS],
              ['Weekends', WEEKENDS],
              ['Every day', EVERY_DAY],
            ].map(([label, days]) => (
              <Pressable key={label} onPress={() => set({ days: days as number })} hitSlop={8}>
                <Text style={[type.meta, { color: form.days === days ? colors.accent : colors.muted }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={type.eyebrow}>Start session</Text>
          {sessions.length === 0 && <Text style={type.body}>Make a session in the Sessions tab first.</Text>}
          {sessions.map((s) => {
            const on = s.id === form.sessionId;
            return (
              <Pressable
                key={s.id}
                onPress={() => set({ sessionId: s.id })}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={[styles.option, on && styles.optionOn]}
              >
                <View style={[styles.radio, on && styles.radioOn]} />
                <View style={{ flex: 1 }}>
                  <Text style={type.label}>{s.name}</Text>
                  <Text style={type.meta}>{s.itemCount === 0 ? 'Empty' : fmtLength(s.totalMs)}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {problem && <Text style={[type.meta, styles.center, { color: colors.danger }]}>{problem}</Text>}
        <Button
          variant="primary"
          label="Save alarm"
          style={styles.big}
          onPress={() => {
            if (problem) return;
            save();
            router.back();
          }}
        />
        {alarmsAvailable && !problem && <Button label={`Test: ring in ${TEST_SECONDS} seconds`} onPress={test} />}
        {id && (
          <Button
            variant="danger"
            label="Delete alarm"
            onPress={() =>
              Alert.alert('Delete this alarm?', undefined, [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => {
                    deleteAlarm(id);
                    router.back();
                  },
                },
              ])
            }
          />
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space.md },
  page: { gap: space.lg, paddingBottom: space.xxl },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: space.lg, gap: space.md },
  center: { textAlign: 'center' },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  presets: { flexDirection: 'row', justifyContent: 'center', gap: space.xl },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionOn: { borderColor: colors.accent, backgroundColor: colors.surfaceRaised },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.muted },
  radioOn: { borderColor: colors.accent, backgroundColor: colors.accent },
  big: { minHeight: 64 },
});
