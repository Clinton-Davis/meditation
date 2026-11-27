// Playback tests (Phase 0 checklist, PRD section 5) and the diagnostics log.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { IconButton } from '@/components/Button';
import { PlayIcon } from '@/components/Icons';
import { Screen } from '@/components/Screen';
import { queueAssets, sampleTrack } from '@/playback/assets';
import { clearLog, onLogChange, readLog } from '@/playback/diagnostics';
import { usePlayer } from '@/playback/PlayerProvider';
import { buildQueue, type QueueInputItem } from '@/playback/queue';
import { colors, radius, space, type } from '@/theme';

const TESTS: { name: string; items: QueueInputItem[] }[] = [
  {
    name: 'Full test',
    items: [
      { kind: 'audio', title: 'Sample track', ...sampleTrack },
      { kind: 'timer', title: '2 min timer', minutes: 2, intervalMinutes: null },
      { kind: 'timer', title: '20 min timer, 5 min bells', minutes: 20, intervalMinutes: 5 },
    ],
  },
  {
    name: 'Short test',
    items: [
      { kind: 'audio', title: 'Sample track', ...sampleTrack },
      { kind: 'timer', title: '2 min timer', minutes: 2, intervalMinutes: null },
    ],
  },
];

export default function TestsScreen() {
  const player = usePlayer();
  const [log, setLog] = useState<string[]>(() => readLog());
  useEffect(() => onLogChange(() => setLog(readLog())), []);

  const run = (t: (typeof TESTS)[number]) => {
    try {
      player.start(t.name, t.items);
      router.push('/player');
    } catch (e) {
      Alert.alert('Could not start', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={[type.meta, { color: colors.accent }]}>‹ Back</Text>
          </Pressable>
          <Text style={type.title}>Playback tests</Text>
        </View>

        <View style={styles.rows}>
          {TESTS.map((t) => {
            const q = buildQueue(t.items, queueAssets);
            return (
              <View key={t.name} style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={type.name}>{t.name}</Text>
                  <Text style={type.meta}>
                    {Math.round(q.totalMs / 60_000)} min · {t.items.length} items
                  </Text>
                </View>
                <IconButton size="row" label={`Play ${t.name}`} icon={<PlayIcon size={18} />} onPress={() => run(t)} />
              </View>
            );
          })}
        </View>

        <View style={styles.logHeader}>
          <Text style={type.eyebrow}>Event log · newest first</Text>
          <Text style={type.meta}>Timer runs are logged here too.</Text>
          <View style={styles.logActions}>
            <Pressable onPress={() => Share.share({ message: log.join('\n') })} hitSlop={12} disabled={log.length === 0}>
              <Text style={[type.meta, { color: colors.accent }]}>Share</Text>
            </Pressable>
            <Pressable onPress={clearLog} hitSlop={12}>
              <Text style={[type.meta, { color: colors.accent }]}>Clear</Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.log}>
          {log.length === 0 && <Text style={type.mono}>Nothing logged yet.</Text>}
          {[...log].reverse().map((line, i) => (
            <Text key={log.length - i} style={type.mono}>{line}</Text>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.lg, paddingBottom: space.xxl },
  header: { gap: space.sm, paddingTop: space.xl },
  rows: { gap: space.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.row,
    paddingVertical: space.lg,
    paddingLeft: space.lg + space.xs,
    paddingRight: space.lg,
  },
  rowText: { flex: 1, gap: 2 },
  logHeader: { gap: space.sm },
  logActions: { flexDirection: 'row', gap: space.xl },
  log: { backgroundColor: colors.surface, borderRadius: radius.row, padding: space.md, gap: 2 },
});
