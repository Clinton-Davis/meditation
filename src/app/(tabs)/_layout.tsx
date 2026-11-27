import { BottomTabBar, Tabs } from 'expo-router/js-tabs';
import type { ReactNode } from 'react';
import type { ColorValue } from 'react-native';

import { AlarmIcon, LibraryIcon, SessionsIcon, TimerIcon } from '@/components/Icons';
import { useRingingRedirect } from '@/alarms/useRingingRedirect';
import { NowPlayingBar } from '@/components/NowPlayingBar';
import { colors, fonts } from '@/theme';

const icon = (Icon: (p: { size?: number; color?: string }) => ReactNode) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Icon size={24} color={String(color)} />;
  };

export default function TabsLayout() {
  useRingingRedirect();
  return (
    <Tabs
      tabBar={(props) => (
        <>
          <NowPlayingBar />
          {/* Extra 16 below the tabs: on the phone the system bar was covering their bottom edge. */}
          <BottomTabBar {...props} insets={{ ...props.insets, bottom: props.insets.bottom + 16 }} />
        </>
      )}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border, paddingTop: 6 },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.bodySemi, fontSize: 12 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Sessions', tabBarIcon: icon(SessionsIcon) }} />
      <Tabs.Screen name="timer" options={{ title: 'Timer', tabBarIcon: icon(TimerIcon) }} />
      <Tabs.Screen name="library" options={{ title: 'Library', tabBarIcon: icon(LibraryIcon) }} />
      <Tabs.Screen name="alarms" options={{ title: 'Alarms', tabBarIcon: icon(AlarmIcon) }} />
    </Tabs>
  );
}
