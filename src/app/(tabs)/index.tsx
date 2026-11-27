// Sessions (home tab, PRD S1, S2): list, one-tap play, new session.
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, IconButton } from '@/components/Button';
import { PlayIcon, SessionsIcon, SettingsIcon } from '@/components/Icons';
import { Screen } from '@/components/Screen';
import { TextPrompt } from '@/components/TextPrompt';
import { createSession, getSessionItems, listSessions, toQueueItems, type SessionSummary } from '@/db/sessions';
import { useDb } from '@/db/store';
import { fmtLength } from '@/format';
import { useStartPlayback } from '@/playback/useStartPlayback';
import { colors, radius, space, type } from '@/theme';

export default function SessionsScreen() {
  const sessions = useDb(listSessions);
  const startPlayback = useStartPlayback();
  const [naming, setNaming] = useState(false);

  const open = (id: string) => router.push({ pathname: '/session/[id]', params: { id } });

  const play = (s: SessionSummary) => {
    const items = getSessionItems(s.id);
    if (items.length === 0) return open(s.id);
    startPlayback(s.name, toQueueItems(items), { sessionId: s.id });
  };

  return (
    <Screen>
      <View style={styles.headerRow}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <Image source={require('../../../assets/logo.png')} style={styles.logo} accessibilityIgnoresInvertColors />
            <Text style={type.eyebrow}>Stillora</Text>
          </View>
          <Text style={type.title}>Sessions</Text>
        </View>
        <Pressable onPress={() => router.push('/settings')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Settings">
          <SettingsIcon size={26} />
        </Pressable>
      </View>

      <FlatList
        data={sessions}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <SessionsIcon size={32} />
            <Text style={type.name}>No sessions yet</Text>
            <Text style={[type.body, styles.emptyText]}>
              A session plays your audio and timers in order, like a morning routine.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => open(item.id)}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceRaised }]}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${item.name}`}
          >
            <View style={styles.rowText}>
              <Text style={type.name} numberOfLines={2}>{item.name}</Text>
              <Text style={type.meta}>
                {item.itemCount === 0
                  ? 'Empty'
                  : `${fmtLength(item.totalMs)} · ${item.itemCount} ${item.itemCount === 1 ? 'item' : 'items'}`}
              </Text>
            </View>
            {item.itemCount > 0 && (
              <IconButton size="row" label={`Play ${item.name}`} icon={<PlayIcon size={18} />} onPress={() => play(item)} />
            )}
          </Pressable>
        )}
      />

      <View style={styles.footer}>
        <Button variant="primary" label="New session" onPress={() => setNaming(true)} />
      </View>

      <TextPrompt
        visible={naming}
        title="New session"
        placeholder="Morning"
        confirmLabel="Create"
        onCancel={() => setNaming(false)}
        onSubmit={(name) => {
          setNaming(false);
          open(createSession(name));
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingTop: space.xl },
  header: { gap: space.xs },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // assets/logo.png is 512 x 384 (transparent, with glow).
  logo: { width: 40, height: 30 },
  list: { gap: space.md, paddingBottom: space.lg, flexGrow: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.row,
    paddingVertical: space.lg,
    paddingLeft: space.lg + space.xs,
    paddingRight: space.lg,
    minHeight: 80,
  },
  rowText: { flex: 1, gap: 2 },
  empty: { alignItems: 'center', gap: space.md, paddingTop: space.xxl * 2, paddingHorizontal: space.xl },
  emptyText: { textAlign: 'center', color: colors.muted },
  footer: { paddingBottom: space.lg },
});
