import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getRingingId, setShowOverLockScreen } from '../../modules/stillora-alarm';

/** Set by the alarm screen while it's showing, so it isn't opened twice. */
export const alarmScreen = { open: false };

/**
 * If an alarm is ringing whenever the app comes to the front (opened from the launcher rather
 * than the alarm notification), go to the alarm screen. When the app leaves the front and
 * nothing rings, stop showing over the lock screen.
 */
export function useRingingRedirect() {
  useEffect(() => {
    const check = () => {
      const id = getRingingId();
      if (id && !alarmScreen.open) router.push({ pathname: '/alarm', params: { id } });
    };
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
      if (s === 'background' && !getRingingId()) setShowOverLockScreen(false);
    });
    return () => sub.remove();
  }, []);
}
