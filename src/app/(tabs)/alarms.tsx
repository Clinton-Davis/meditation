// Alarms tab: wake-up alarms that ring with the bells and start a session.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, FlatList, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { AlarmIcon } from '@/components/Icons';
import { Screen } from '@/components/Screen';
import { daysLabel, fmtTime, nextRing, untilLabel } from '@/alarms/schedule';
import { canRing, listAlarms, setAlarmEnabled, type Alarm } from '@/db/alarms';
import { useDb } from '@/db/store';
import { colors, radius, space, type } from '@/theme';

import {
  alarmsAvailable,
  getAlarmPermissions,
  openAlarmSettings,
  requestNotificationPermission,
  type AlarmPermissions,
} from '../../../modules/stillora-alarm';

function usePermissions() {
  const [perms, setPerms] = useState<AlarmPermissions>(() => getAlarmPermissions());
  useEffect(() => {
    // Re-check when coming back from the settings app.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setPerms(getAlarmPermissions()));
    return () => sub.remove();
  }, []);
  return [perms, () => setPerms(getAlarmPermissions())] as const;
}

export default function AlarmsScreen() {
  const alarms = useDb(listAlarms);
  const [perms, refresh] = usePermissions();
  const now = new Date();

  const next = alarms
    .filter(canRing)
    .map((a) => nextRing(a.hour, a.minute, a.days, now))
    .filter((d): d is Date => d !== null)
    .sort((a, b) => a.getTime() - b.getTime())[0];

  const open = (id?: string) => router.push(id ? { pathname: '/alarm-edit', params: { id } } : '/alarm-edit');

  const warnings: { text: string; action: string; onPress: () => void }[] = [];
  if (!alarmsAvailable) {
    warnings.push({ text: 'This version of the app was built before alarms. Install the new build to use them.', action: '', onPress: () => {} });
  } else {
    if (!perms.notifications)
      warnings.push({
        text: 'Notifications are off, so the alarm screen can’t appear.',
        action: 'Allow notifications',
        onPress: async () => {
          await requestNotificationPermission();
          refresh();
          if (!getAlarmPermissions().notifications) openAlarmSettings('notifications');
        },
      });
    if (!perms.fullScreen)
      warnings.push({
        text: 'Full-screen alarms are off, so the alarm won’t show over the lock screen.',
        action: 'Allow full screen',
        onPress: () => openAlarmSettings('fullScreen'),
      });
    if (!perms.exactAlarms)
      warnings.push({
        text: 'Exact alarms are off, so alarms may ring late.',
        action: 'Allow exact alarms',
        onPress: () => openAlarmSettings('exactAlarms'),
      });
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={type.eyebrow}>{next ? `Next ${untilLabel(next, now)}` : 'Stillora'}</Text>
        <Text style={type.title}>Alarms</Text>
      </View>

      {warnings.map((w) => (
        <View key={w.text} style={styles.warning}>
          <Text style={type.body}>{w.text}</Text>
          {!!w.action && (
            <Pressable onPress={w.onPress} hitSlop={8}>
              <Text style={[type.label, { color: colors.accent }]}>{w.action}</Text>
            </Pressable>
          )}
        </View>
      ))}

      <FlatList
        data={alarms}
        keyExtractor={(a) => a.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <AlarmIcon size={32} />
            <Text style={type.name}>No alarms yet</Text>
            <Text style={[type.body, styles.emptyText]}>
              Wake to soft bells that grow until you press Start session. Your chosen session then begins.
            </Text>
          </View>
        }
        renderItem={({ item }) => <AlarmRow alarm={item} onPress={() => open(item.id)} />}
      />

      <View style={styles.footer}>
        <Button variant="primary" label="New alarm" onPress={() => open()} />
      </View>
    </Screen>
  );
}

function AlarmRow({ alarm, onPress }: { alarm: Alarm; onPress: () => void }) {
  const dim = !alarm.enabled;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceRaised }]}
      accessibilityRole="button"
      accessibilityLabel={`Edit alarm ${fmtTime(alarm.hour, alarm.minute)}`}
    >
      <View style={styles.rowText}>
        <Text style={[styles.time, dim && { color: colors.muted }]}>{fmtTime(alarm.hour, alarm.minute)}</Text>
        <Text style={type.meta} numberOfLines={1}>
          {daysLabel(alarm.days)} · {alarm.sessionName ?? 'No session chosen'}
        </Text>
      </View>
      <Switch
        value={alarm.enabled}
        onValueChange={(on) => setAlarmEnabled(alarm.id, on)}
        trackColor={{ true: colors.accent, false: colors.border }}
        thumbColor={colors.text}
        accessibilityLabel={alarm.enabled ? 'Turn alarm off' : 'Turn alarm on'}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.xs, paddingTop: space.xl },
  warning: {
    backgroundColor: colors.surface,
    borderRadius: radius.row,
    borderLeftWidth: 3,
    borderLeftColor: colors.danger,
    padding: space.lg,
    gap: space.sm,
  },
  list: { gap: space.md, paddingBottom: space.lg, flexGrow: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.row,
    paddingVertical: space.md,
    paddingLeft: space.lg + space.xs,
    paddingRight: space.lg,
  },
  rowText: { flex: 1, gap: 2 },
  time: { ...type.clock, fontSize: 40, lineHeight: 48 },
  empty: { alignItems: 'center', gap: space.md, paddingTop: space.xxl * 2, paddingHorizontal: space.xl },
  emptyText: { textAlign: 'center', color: colors.muted },
  footer: { paddingBottom: space.lg },
});
