// Player (PRD section 1): current item, item and total progress, pause, skip item, stop.
import { Redirect, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, IconButton } from '@/components/Button';
import { ChevronDownIcon, PauseIcon, PlayIcon, SkipIcon, StopIcon } from '@/components/Icons';
import { ItemSteps, ProgressBar, ProgressRing } from '@/components/Progress';
import { Screen } from '@/components/Screen';
import { fmtClock, usePlayer } from '@/playback/PlayerProvider';
import { space, type } from '@/theme';

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export default function PlayerScreen() {
  const { active, playing, progress, togglePause, skipItem, stop, dismiss } = usePlayer();
  if (!active || !progress) return <Redirect href="/" />;

  const { queue, finished } = active;
  const multi = queue.spans.length > 1;
  const itemLeft = progress.item.durationMs - progress.itemElapsedMs;

  return (
    <Screen style={styles.screen}>
      <View style={styles.top}>
        <Pressable onPress={close} hitSlop={16} accessibilityRole="button" accessibilityLabel="Hide player">
          <ChevronDownIcon size={28} />
        </Pressable>
        <Text style={type.eyebrow} numberOfLines={1}>{active.name}</Text>
        <View style={{ width: 28 }} />
      </View>

      <View style={styles.center}>
        {finished ? (
          <>
            <Text style={type.heading}>Complete</Text>
            <Text style={type.meta}>{fmtClock(queue.totalMs)}</Text>
          </>
        ) : (
          <>
            <Text style={[type.heading, styles.centerText]}>{progress.item.title}</Text>
            <Text style={type.meta}>{playing ? progress.trackLabel : 'Paused'}</Text>
          </>
        )}
      </View>

      <View style={styles.center}>
        <ProgressRing progress={finished ? 1 : progress.itemElapsedMs / progress.item.durationMs} size={240}>
          <Text style={type.clock}>{finished ? '0:00' : fmtClock(itemLeft)}</Text>
          <Text style={type.meta}>{multi ? 'left in item' : 'left'}</Text>
        </ProgressRing>
      </View>

      {multi && (
        <View style={styles.total}>
          <ItemSteps count={queue.spans.length} current={finished ? queue.spans.length : progress.item.itemIndex} />
          <View style={styles.totalLabels}>
            <Text style={type.meta}>{fmtClock(progress.totalElapsedMs)}</Text>
            <Text style={type.meta}>{fmtClock(queue.totalMs)}</Text>
          </View>
          <ProgressBar progress={progress.totalElapsedMs / queue.totalMs} />
        </View>
      )}

      <View style={styles.spacer} />

      {finished ? (
        <Button
          variant="primary"
          label="Done"
          style={styles.done}
          onPress={() => {
            dismiss();
            close();
          }}
        />
      ) : (
        <View style={styles.controls}>
          <IconButton
            label="Stop"
            icon={<StopIcon />}
            onPress={() => {
              stop();
              close();
            }}
          />
          <IconButton
            size="primary"
            label={playing ? 'Pause' : 'Resume'}
            icon={playing ? <PauseIcon size={30} /> : <PlayIcon size={30} />}
            onPress={togglePause}
          />
          {multi ? (
            <IconButton label="Skip to next item" icon={<SkipIcon />} onPress={skipItem} />
          ) : (
            <View style={styles.placeholder} />
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingBottom: space.xxl, gap: space.xl },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space.md },
  center: { alignItems: 'center', gap: space.xs },
  centerText: { textAlign: 'center' },
  total: { gap: space.sm },
  totalLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  spacer: { flex: 1 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xxl },
  placeholder: { width: 56, height: 56 },
  done: { minHeight: 64 },
});
