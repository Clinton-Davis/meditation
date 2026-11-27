// Settings (PRD section 1): quiet mode and Do Not Disturb access, plus the playback tests.
import { Link, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { BackIcon } from '@/components/Icons';
import { Screen } from '@/components/Screen';
import { isQuietModeEnabled, setQuietModeEnabled } from '@/playback/quietMode';
import { colors, radius, space, type } from '@/theme';

import { hasDndAccess, openDndAccessSettings, quietAvailable } from '../../modules/stillora-alarm';

export default function SettingsScreen() {
  const [quiet, setQuiet] = useState(isQuietModeEnabled);
  const [access, setAccess] = useState(hasDndAccess);

  // Re-check after coming back from the system settings page.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setAccess(hasDndAccess()));
    return () => sub.remove();
  }, []);

  const toggle = (on: boolean) => {
    setQuiet(on);
    setQuietModeEnabled(on);
    if (on && !hasDndAccess()) openDndAccessSettings();
  };

  return (
    <Screen>
      <View style={styles.top}>
        <Pressable onPress={() => router.back()} hitSlop={16} accessibilityRole="button" accessibilityLabel="Back">
          <BackIcon size={28} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={type.title}>Settings</Text>

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={type.name}>Quiet mode</Text>
              <Text style={type.meta}>
                Turns on Do Not Disturb while a session plays, and off again when it ends or you stop it. Your
                session, alarms and repeat callers still come through. Your own Do Not Disturb settings aren’t
                changed.
              </Text>
            </View>
            <Switch
              value={quiet}
              onValueChange={toggle}
              disabled={!quietAvailable}
              trackColor={{ true: colors.accent, false: colors.border }}
              thumbColor={colors.text}
              accessibilityLabel="Quiet mode"
            />
          </View>

          {!quietAvailable && (
            <Text style={[type.body, styles.warning]}>This version of the app was built before quiet mode. Install the new build.</Text>
          )}
          {quietAvailable && quiet && !access && (
            <View style={styles.warningBox}>
              <Text style={type.body}>
                Stillora needs Do Not Disturb access to do this. Sessions still play without it.
              </Text>
              <Pressable onPress={openDndAccessSettings} hitSlop={8}>
                <Text style={[type.label, { color: colors.accent }]}>Allow access</Text>
              </Pressable>
            </View>
          )}
          {quietAvailable && quiet && access && <Text style={[type.meta, { color: colors.accent }]}>Ready</Text>}
        </View>

        <Link href="/tests" style={[type.meta, styles.tests]}>
          Playback tests and log
        </Link>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingTop: space.md },
  page: { gap: space.lg, paddingBottom: space.xxl },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: space.lg, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rowText: { flex: 1, gap: space.xs },
  warning: { color: colors.danger },
  warningBox: { borderLeftWidth: 3, borderLeftColor: colors.danger, paddingLeft: space.md, gap: space.sm },
  tests: { textAlign: 'center', paddingVertical: space.xl, color: colors.muted, textDecorationLine: 'underline' },
});
