import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { usePlayer, fmtClock } from '@/playback/PlayerProvider';
import { colors, radius, space, type } from '@/theme';

import { IconButton } from './Button';
import { PauseIcon, PlayIcon } from './Icons';
import { ProgressBar } from './Progress';

/** Shown above the tab bar while something is playing; tap to open the player. */
export function NowPlayingBar() {
  const { active, playing, progress, togglePause } = usePlayer();
  if (!active || !progress) return null;
  const left = active.queue.totalMs - progress.totalElapsedMs;
  return (
    <View style={styles.wrap}>
      <Pressable style={styles.bar} onPress={() => router.push('/player')} accessibilityRole="button" accessibilityLabel="Open player">
        <View style={styles.text}>
          <Text style={type.label} numberOfLines={1}>{active.name}</Text>
          <Text style={type.meta}>{active.finished ? 'Finished' : `${fmtClock(left)} left`}</Text>
        </View>
        {!active.finished && (
          <IconButton
            size="row"
            label={playing ? 'Pause' : 'Resume'}
            icon={playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
            onPress={togglePause}
          />
        )}
      </Pressable>
      <ProgressBar progress={progress.totalElapsedMs / active.queue.totalMs} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.surface, borderTopLeftRadius: radius.row, borderTopRightRadius: radius.row, overflow: 'hidden' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg + space.xs },
  text: { flex: 1, gap: 2 },
});
