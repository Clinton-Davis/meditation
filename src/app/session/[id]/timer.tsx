// Add a timer to a session, or change one (itemId param).
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { BackIcon } from '@/components/Icons';
import { Screen } from '@/components/Screen';
import { TimerForm, bellSummary } from '@/components/TimerForm';
import { getSetting } from '@/db/db';
import { addTimerToSession, getTimerItem, updateTimerItem } from '@/db/sessions';
import { DEFAULT_TIMER, normalizeTimer, type TimerSettings } from '@/playback/timer';
import { space, type } from '@/theme';

export default function SessionTimer() {
  const { id, itemId } = useLocalSearchParams<{ id: string; itemId?: string }>();
  const [settings, setSettings] = useState<TimerSettings>(
    () => (itemId && getTimerItem(itemId)) || normalizeTimer(getSetting('timer', DEFAULT_TIMER)),
  );

  const save = () => {
    if (itemId) updateTimerItem(id, itemId, settings);
    else addTimerToSession(id, settings);
    router.back();
  };

  return (
    <Screen>
      <View style={styles.top}>
        <Pressable onPress={() => router.back()} hitSlop={16} accessibilityRole="button" accessibilityLabel="Back">
          <BackIcon size={28} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Text style={type.title}>{itemId ? 'Change timer' : 'Add timer'}</Text>
        <TimerForm value={settings} onChange={setSettings} />
        <Text style={[type.meta, styles.note]}>{bellSummary(settings)}</Text>
        <Button variant="primary" label={itemId ? 'Save' : 'Add to session'} onPress={save} style={styles.save} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingTop: space.md },
  page: { gap: space.lg, paddingBottom: space.xxl },
  note: { textAlign: 'center' },
  save: { minHeight: 64 },
});
