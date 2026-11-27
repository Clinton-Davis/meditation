// Quiet mode (PRD Q1): Do Not Disturb on while a session plays, off when it ends or stops.
import { getSetting, setSetting } from '@/db/db';

import { setDnd } from '../../modules/stillora-alarm';

const ENABLED = 'quietMode';
/** Set while our rule is on, so a session killed mid-way is cleaned up on the next launch. */
const ACTIVE = 'quietModeActive';

export const isQuietModeEnabled = () => getSetting(ENABLED, false);
export const setQuietModeEnabled = (on: boolean) => setSetting(ENABLED, on);

/** Session start. Does nothing if quiet mode is off or access isn't granted (the session still plays). */
export function quietOn() {
  if (!isQuietModeEnabled()) return;
  if (setDnd(true)) setSetting(ACTIVE, true);
}

/** Session end, stop, or app launch after a killed session. */
export function quietOff() {
  if (!getSetting(ACTIVE, false)) return;
  setDnd(false);
  setSetting(ACTIVE, false);
}
