// Library (PRD L1, L3): import MP3s, preview, rename, delete.
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, IconButton } from '@/components/Button';
import { LibraryIcon, MicIcon, MoreIcon, PlayIcon } from '@/components/Icons';
import { OptionsSheet } from '@/components/OptionsSheet';
import { Screen } from '@/components/Screen';
import { TextPrompt } from '@/components/TextPrompt';
import { deleteAudio, importAudio, listAudio, renameAudio, sessionsUsing, audioUri, type AudioItem } from '@/db/library';
import { useDb } from '@/db/store';
import { fmtClock } from '@/playback/PlayerProvider';
import { useStartPlayback } from '@/playback/useStartPlayback';
import { colors, radius, space, type } from '@/theme';

export default function LibraryScreen() {
  const items = useDb(listAudio);
  const startPlayback = useStartPlayback();
  const [importing, setImporting] = useState(false);
  const [renaming, setRenaming] = useState<AudioItem | null>(null);
  const [menuFor, setMenuFor] = useState<AudioItem | null>(null);

  const doImport = async () => {
    setImporting(true);
    try {
      const { failed } = await importAudio();
      if (failed.length) {
        Alert.alert("Some files couldn't be added", `These don't seem to be playable audio:\n\n${failed.join('\n')}`);
      }
    } catch (e) {
      Alert.alert('Import failed', e instanceof Error ? e.message : String(e));
    } finally {
      setImporting(false);
    }
  };

  const preview = (item: AudioItem) =>
    startPlayback(item.title, [{ kind: 'audio', title: item.title, source: audioUri(item.fileName), durationMs: item.durationMs }], {
      log: false,
    });

  const confirmDelete = (item: AudioItem) => {
    const used = sessionsUsing(item.id);
    const message = used.length
      ? `It will also be removed from: ${used.map((s) => `"${s.name}"`).join(', ')}.`
      : 'The audio file will be deleted from the app.';
    Alert.alert(`Delete "${item.title}"?`, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteAudio(item.id) },
    ]);
  };

  const options = (item: AudioItem) => setMenuFor(item);
  const recordAgain = (item: AudioItem) => router.push({ pathname: '/record', params: { id: item.id } });

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={type.eyebrow}>Stillora</Text>
        <Text style={type.title}>Library</Text>
      </View>

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <LibraryIcon size={32} />
            <Text style={type.name}>Nothing here yet</Text>
            <Text style={[type.body, styles.emptyText]}>
              Record your affirmations, or add guided meditations and breathing tracks from your phone.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => options(item)}
            onLongPress={() => options(item)}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceRaised }]}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, options`}
          >
            <View style={styles.rowText}>
              <Text style={type.name} numberOfLines={2}>{item.title}</Text>
              <View style={styles.meta}>
                {item.source === 'recording' && <MicIcon size={14} />}
                <Text style={type.meta}>{fmtClock(item.durationMs)}</Text>
              </View>
            </View>
            <MoreIcon />
            <IconButton size="row" label={`Preview ${item.title}`} icon={<PlayIcon size={18} />} onPress={() => preview(item)} />
          </Pressable>
        )}
      />

      <View style={styles.footer}>
        {importing ? (
          <View style={styles.importing}>
            <ActivityIndicator color={colors.accent} />
            <Text style={type.meta}>Adding…</Text>
          </View>
        ) : (
          <View style={styles.buttons}>
            <Button variant="primary" label="Record" onPress={() => router.push('/record')} style={styles.button} />
            <Button label="Add from phone" onPress={doImport} style={styles.button} />
          </View>
        )}
      </View>

      <OptionsSheet
        visible={!!menuFor}
        title={menuFor?.title}
        onClose={() => setMenuFor(null)}
        options={
          menuFor
            ? [
                ...(menuFor.source === 'recording'
                  ? [{ label: 'Record again or edit script', onPress: () => recordAgain(menuFor) }]
                  : []),
                { label: 'Rename', onPress: () => setRenaming(menuFor) },
                { label: 'Delete', destructive: true, onPress: () => confirmDelete(menuFor) },
              ]
            : []
        }
      />

      <TextPrompt
        visible={!!renaming}
        title="Rename"
        initial={renaming?.title}
        onCancel={() => setRenaming(null)}
        onSubmit={(title) => {
          if (renaming) renameAudio(renaming.id, title);
          setRenaming(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.xs, paddingTop: space.xl },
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
  },
  rowText: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  buttons: { flexDirection: 'row', gap: space.md },
  button: { flex: 1 },
  empty: { alignItems: 'center', gap: space.md, paddingTop: space.xxl * 2, paddingHorizontal: space.xl },
  emptyText: { textAlign: 'center', color: colors.muted },
  footer: { paddingBottom: space.lg },
  importing: { flexDirection: 'row', gap: space.sm, alignItems: 'center', justifyContent: 'center', minHeight: 56 },
});
