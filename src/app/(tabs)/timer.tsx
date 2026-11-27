// Standalone timer (PRD T1, T2): any whole-minute length, bells as often as you like.
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TimerForm, bellSummary } from '@/components/TimerForm';
import { getSetting, setSetting } from '@/db/db';
import { DEFAULT_TIMER, normalizeTimer, timerItem, type TimerSettings } from '@/playback/timer';
import { useStartPlayback } from '@/playback/useStartPlayback';
import { space, type } from '@/theme';

function endsAt(minutes: number) {
  return new Date(Date.now() + minutes * 60_000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function TimerScreen() {
  const startPlayback = useStartPlayback();
  const [settings, setSettings] = useState<TimerSettings>(() => normalizeTimer(getSetting('timer', DEFAULT_TIMER)));

  const change = (s: TimerSettings) => {
    setSettings(s);
    setSetting('timer', s);
  };

  const begin = () => {
    const item = timerItem(settings);
    startPlayback(item.title, [item]);
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={type.eyebrow}>Timer</Text>
          <Text style={type.title}>Sit in silence</Text>
        </View>
        <TimerForm value={settings} onChange={change} />
        <View style={styles.footer}>
          <Text style={[type.meta, styles.note]}>
            {bellSummary(settings)} Ends about {endsAt(settings.minutes)}.
          </Text>
          <Button variant="primary" label="Start" onPress={begin} style={styles.start} />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.lg, paddingBottom: space.xxl },
  header: { gap: space.xs, paddingTop: space.xl },
  note: { textAlign: 'center' },
  footer: { gap: space.md, paddingTop: space.sm },
  start: { minHeight: 64 },
});
