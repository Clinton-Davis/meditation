// Pick library audio to add to a session. Can also import straight from here.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { BackIcon, PlusIcon } from '@/components/Icons';
import { Screen } from '@/components/Screen';
import { importAudio, listAudio } from '@/db/library';
import { addAudioToSession } from '@/db/sessions';
import { useDb } from '@/db/store';
import { fmtClock } from '@/playback/PlayerProvider';
import { colors, radius, space, type } from '@/theme';

export default function AddAudio() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const items = useDb(listAudio);
  const [importing, setImporting] = useState(false);

  const doImport = async () => {
    setImporting(true);
    try {
      const { failed } = await importAudio();
      if (failed.length) Alert.alert("Some files couldn't be added", failed.join('\n'));
    } finally {
      setImporting(false);
    }
  };

  return (
    <Screen>
      <View style={styles.top}>
        <Pressable onPress={() => router.back()} hitSlop={16} accessibilityRole="button" accessibilityLabel="Back">
          <BackIcon size={28} />
        </Pressable>
      </View>
      <Text style={type.title}>Add audio</Text>

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={[type.body, styles.empty]}>Your library is empty. Add audio from your phone first.</Text>}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => {
              addAudioToSession(id, item.id);
              router.back();
            }}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceRaised }]}
            accessibilityRole="button"
            accessibilityLabel={`Add ${item.title}`}
          >
            <View style={styles.rowText}>
              <Text style={type.name} numberOfLines={2}>{item.title}</Text>
              <Text style={type.meta}>{fmtClock(item.durationMs)}</Text>
            </View>
            <PlusIcon color={colors.accent} />
          </Pressable>
        )}
      />

      <View style={styles.footer}>
        {importing ? (
          <ActivityIndicator color={colors.accent} style={{ minHeight: 56 }} />
        ) : (
          <Button label="Add audio from phone" onPress={doImport} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingTop: space.md },
  list: { gap: space.md, paddingBottom: space.lg, flexGrow: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.row,
    paddingVertical: space.lg,
    paddingHorizontal: space.lg + space.xs,
  },
  rowText: { flex: 1, gap: 2 },
  empty: { color: colors.muted, textAlign: 'center', paddingTop: space.xxl },
  footer: { paddingBottom: space.lg },
});
