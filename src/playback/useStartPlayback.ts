import { router } from 'expo-router';
import { useCallback } from 'react';
import { Alert } from 'react-native';

import { usePlayer, type StartOptions } from './PlayerProvider';
import type { QueueInputItem } from './queue';

/**
 * Start something and open the player. Asks first if a session is already playing,
 * and shows an alert instead of crashing if the queue can't be built.
 */
export function useStartPlayback() {
  const player = usePlayer();
  return useCallback(
    (name: string, items: QueueInputItem[], options?: StartOptions) => {
      const go = () => {
        try {
          player.start(name, items, options);
          router.push('/player');
        } catch (e) {
          Alert.alert(`Could not start ${name}`, e instanceof Error ? e.message : String(e));
        }
      };
      if (player.active && !player.active.finished) {
        Alert.alert('Stop what is playing?', `"${player.active.name}" is still playing.`, [
          { text: 'Keep it', style: 'cancel' },
          { text: 'Stop it', style: 'destructive', onPress: go },
        ]);
      } else {
        go();
      }
    },
    [player],
  );
}
