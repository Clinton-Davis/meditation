// Session editor (PRD S1): rename, add, remove, drag to reorder (saved immediately), play, delete.
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import ReorderableList, { reorderItems, useIsActive, useReorderableDrag } from 'react-native-reorderable-list';

import { Button } from '@/components/Button';
import { BackIcon, BellIcon, CloseIcon, DragIcon, LibraryIcon, MoreIcon } from '@/components/Icons';
import { Screen } from '@/components/Screen';
import { TextPrompt } from '@/components/TextPrompt';
import {
  deleteSession,
  getSession,
  getSessionItems,
  removeSessionItem,
  renameSession,
  reorderSessionItems,
  toQueueItems,
  totalMs,
  type SessionItem,
} from '@/db/sessions';
import { useDb } from '@/db/store';
import { fmtLength } from '@/format';
import { fmtClock } from '@/playback/PlayerProvider';
import { useStartPlayback } from '@/playback/useStartPlayback';
import { colors, radius, space, type } from '@/theme';

function back() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export default function SessionEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useDb(() => getSession(id), id);
  const items = useDb(() => getSessionItems(id), id);
  const startPlayback = useStartPlayback();
  const [renaming, setRenaming] = useState(false);

  if (!session) {
    return (
      <Screen>
        <View style={styles.top}>
          <Pressable onPress={back} hitSlop={16} accessibilityLabel="Back">
            <BackIcon size={28} />
          </Pressable>
        </View>
        <Text style={type.body}>This session no longer exists.</Text>
      </Screen>
    );
  }

  const options = () =>
    Alert.alert(session.name, undefined, [
      { text: 'Rename', onPress: () => setRenaming(true) },
      {
        text: 'Delete session',
        style: 'destructive',
        onPress: () =>
          Alert.alert(`Delete "${session.name}"?`, 'Your library audio is kept.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () => {
                deleteSession(session.id);
                back();
              },
            },
          ]),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const remove = (item: SessionItem) =>
    Alert.alert(`Remove "${item.title}"?`, item.type === 'audio' ? 'It stays in your library.' : undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeSessionItem(session.id, item.id) },
    ]);

  const editTimer = (item: SessionItem) =>
    router.push({ pathname: '/session/[id]/timer', params: { id: session.id, itemId: item.id } });

  const total = totalMs(items);

  const header = (
    <View style={styles.headerBlock}>
      <Pressable onPress={() => setRenaming(true)} accessibilityRole="button" accessibilityLabel={`Rename ${session.name}`}>
        <Text style={type.title}>{session.name}</Text>
      </Pressable>
      <Text style={type.meta}>
        {items.length === 0
          ? 'Add audio and timers below.'
          : `${fmtLength(total)} · ${items.length} ${items.length === 1 ? 'item' : 'items'}${items.length > 1 ? ' · 5 s between items' : ''}`}
      </Text>
      {items.length > 0 && (
        <Button
          variant="primary"
          label="Play"
          style={styles.play}
          onPress={() => startPlayback(session.name, toQueueItems(items), { sessionId: session.id })}
        />
      )}
      {items.length > 1 && <Text style={[type.meta, styles.hint]}>Hold the dots to drag items into order.</Text>}
    </View>
  );

  const footer = (
    <View style={styles.addRow}>
      <Button
        label="+ Audio"
        style={styles.add}
        onPress={() => router.push({ pathname: '/session/[id]/add', params: { id: session.id } })}
      />
      <Button
        label="+ Timer"
        style={styles.add}
        onPress={() => router.push({ pathname: '/session/[id]/timer', params: { id: session.id } })}
      />
    </View>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <Pressable onPress={back} hitSlop={16} accessibilityRole="button" accessibilityLabel="Back">
          <BackIcon size={28} />
        </Pressable>
        <Pressable onPress={options} hitSlop={16} accessibilityRole="button" accessibilityLabel="Session options">
          <MoreIcon size={26} />
        </Pressable>
      </View>

      <ReorderableList
        data={items}
        keyExtractor={(i) => i.id}
        onReorder={({ from, to }) => reorderSessionItems(session.id, reorderItems(items, from, to).map((i) => i.id))}
        renderItem={({ item }) => <ItemRow item={item} onRemove={remove} onEdit={editTimer} />}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        contentContainerStyle={styles.list}
        shouldUpdateActiveItem
      />

      <TextPrompt
        visible={renaming}
        title="Rename session"
        initial={session.name}
        onCancel={() => setRenaming(false)}
        onSubmit={(name) => {
          renameSession(session.id, name);
          setRenaming(false);
        }}
      />
    </Screen>
  );
}

const ItemRow = memo(function ItemRow({
  item,
  onRemove,
  onEdit,
}: {
  item: SessionItem;
  onRemove: (i: SessionItem) => void;
  onEdit: (i: SessionItem) => void;
}) {
  const drag = useReorderableDrag();
  const active = useIsActive();
  const isTimer = item.type === 'timer';
  return (
    <View style={[styles.row, active && styles.rowActive]}>
      <Pressable onPressIn={drag} hitSlop={8} style={styles.handle} accessibilityLabel={`Drag ${item.title}`}>
        <DragIcon />
      </Pressable>
      <Pressable
        style={styles.rowMain}
        onPress={isTimer ? () => onEdit(item) : undefined}
        disabled={!isTimer}
        accessibilityRole={isTimer ? 'button' : undefined}
        accessibilityLabel={isTimer ? `Edit ${item.title}` : item.title}
      >
        {isTimer ? <BellIcon size={18} color={colors.accent} /> : <LibraryIcon size={18} color={colors.accent} />}
        <View style={styles.rowText}>
          <Text style={type.label} numberOfLines={2}>{item.title}</Text>
          <Text style={type.meta}>{isTimer ? `${fmtLength(item.durationMs)} · tap to change` : fmtClock(item.durationMs)}</Text>
        </View>
      </Pressable>
      <Pressable onPress={() => onRemove(item)} hitSlop={12} style={styles.remove} accessibilityLabel={`Remove ${item.title}`}>
        <CloseIcon />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space.md },
  headerBlock: { gap: space.sm, paddingBottom: space.lg },
  play: { minHeight: 64, marginTop: space.sm },
  hint: { textAlign: 'center' },
  list: { paddingBottom: space.xxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.row,
    marginBottom: space.md,
    minHeight: 72,
  },
  rowActive: { backgroundColor: colors.surfaceRaised, boxShadow: '0 6px 20px rgba(0,0,0,0.45)' },
  handle: { paddingHorizontal: space.md, alignSelf: 'stretch', justifyContent: 'center' },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  rowText: { flex: 1, gap: 2 },
  remove: { paddingHorizontal: space.lg, alignSelf: 'stretch', justifyContent: 'center' },
  addRow: { flexDirection: 'row', gap: space.md, paddingTop: space.sm },
  add: { flex: 1 },
});
