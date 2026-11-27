// The alarm screen: shown over the lock screen while the bells ring. One button: Start session.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { alarmScreen } from '@/alarms/useRingingRedirect';
import { fmtTime } from '@/alarms/schedule';
import { getAlarm } from '@/db/alarms';
import { getSession, getSessionItems, toQueueItems } from '@/db/sessions';
import { usePlayer } from '@/playback/PlayerProvider';
import { colors, fonts, glow, space, type } from '@/theme';

import { setShowOverLockScreen, stopRinging } from '../../modules/stillora-alarm';

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export default function AlarmScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const player = usePlayer();
  const now = useNow();
  const alarm = id ? getAlarm(id) : null;
  const session = alarm?.sessionId ? getSession(alarm.sessionId) : null;
  const items = session ? getSessionItems(session.id) : [];

  useEffect(() => {
    alarmScreen.open = true;
    setShowOverLockScreen(true);
    // The bells don't stop for the back button; only the button below stops them.
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => {
      alarmScreen.open = false;
      sub.remove();
    };
  }, []);

  const start = () => {
    stopRinging();
    if (session && items.length > 0) {
      try {
        player.start(session.name, toQueueItems(items), { sessionId: session.id });
        router.replace('/player');
        return;
      } catch {
        // Fall through to home if the session can't be built.
      }
    }
    setShowOverLockScreen(false);
    router.replace('/');
  };

  const canStart = !!session && items.length > 0;

  return (
    <Screen style={styles.screen}>
      <View style={styles.center}>
        <Text style={type.eyebrow}>Good morning</Text>
        <Text style={styles.clock}>{fmtTime(now.getHours(), now.getMinutes())}</Text>
        <Text style={[type.name, styles.session]}>{session ? session.name : 'Stillora'}</Text>
      </View>
      <Button
        variant="primary"
        large
        label={canStart ? 'Start session' : 'Stop alarm'}
        onPress={start}
        style={styles.button}
      />
      {!canStart && (
        <Text style={[type.meta, styles.note]}>
          {session ? 'This session is empty.' : 'This alarm has no session.'} Choose one in the Alarms tab.
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { justifyContent: 'center', paddingBottom: space.xxl * 2, gap: space.xxl * 2 },
  center: { alignItems: 'center', gap: space.sm },
  clock: { fontFamily: fonts.display, fontSize: 88, lineHeight: 100, color: colors.text, fontVariant: ['tabular-nums'] },
  session: { color: colors.muted, textAlign: 'center' },
  button: { minHeight: 96, boxShadow: glow.strong },
  note: { textAlign: 'center' },
});
