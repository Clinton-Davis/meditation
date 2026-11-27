import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { syncAlarms } from '@/db/alarms';
import { migrate } from '@/db/db';
import { fixUpOpenLogs } from '@/db/sessionLog';
import { subscribe } from '@/db/store';
import { Intro } from '@/components/Intro';
import { PlayerProvider } from '@/playback/PlayerProvider';
import { quietOff } from '@/playback/quietMode';
import { colors } from '@/theme';

import { getRingingId } from '../../modules/stillora-alarm';

// Before any screen reads the database. Closes log rows left open by a killed session (S3).
migrate();
fixUpOpenLogs();
// A session killed mid-way may have left Do Not Disturb on (Q1).
quietOff();
// Keep the native alarm schedule in step with the database: on launch and after every change
// (an alarm edited, a session renamed or deleted).
syncAlarms();
subscribe(syncAlarms);

// The splash stays up until the intro's first frame (or until we decide to skip the intro).
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  // No intro when an alarm is ringing: straight to the alarm screen.
  const [intro, setIntro] = useState(() => !getRingingId());
  useEffect(() => {
    if (!intro) SplashScreen.hide();
  }, [intro]);
  const endIntro = useCallback(() => setIntro(false), []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <PlayerProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="player" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="tests" />
          <Stack.Screen name="session/[id]/index" />
          <Stack.Screen name="session/[id]/add" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="session/[id]/timer" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="alarm-edit" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="settings" />
          <Stack.Screen name="record" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
          <Stack.Screen name="alarm" options={{ animation: 'fade', gestureEnabled: false }} />
        </Stack>
        {intro && <Intro onDone={endIntro} />}
      </PlayerProvider>
    </GestureHandlerRootView>
  );
}
