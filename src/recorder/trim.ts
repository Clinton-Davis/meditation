// Where to cut silence off a recording (PRD L2). Pure, unit-tested.
// Input: loudness samples taken while recording (peak dB per ~100 ms, from the recorder's metering).

export type Level = { /** ms since recording started, at the end of this sample */ t: number; db: number };
export type Trim = { startMs: number; endMs: number };

export const PAD_MS = 2000;
/** How far above the background noise counts as voice. */
const VOICE_ABOVE_NOISE_DB = 15;
/** Voice must be at least this loud relative to the loudest moment (ignores very quiet rooms). */
const VOICE_BELOW_PEAK_DB = 10;
/** Consecutive loud samples needed, so a single click (like tapping Stop) isn't taken for voice. */
const RUN = 2;

/**
 * Start and end to keep: from 2 s before the first voice to 2 s after the last. Null means keep
 * the whole take: there's no clear silence to cut, or cutting would remove almost nothing.
 */
export function findTrim(levels: Level[], durationMs: number, padMs = PAD_MS): Trim | null {
  if (levels.length < 5 || durationMs <= 0) return null;
  const sorted = levels.map((l) => l.db).sort((a, b) => a - b);
  const noise = sorted[Math.floor(sorted.length * 0.1)];
  const peak = sorted[sorted.length - 1];
  if (peak - noise < VOICE_ABOVE_NOISE_DB) return null;
  const threshold = Math.min(noise + VOICE_ABOVE_NOISE_DB, peak - VOICE_BELOW_PEAK_DB);

  const loud = levels.map((l) => l.db >= threshold);
  const runAt = (i: number) => {
    for (let k = 0; k < RUN; k++) if (!loud[i + k]) return false;
    return true;
  };
  let first = -1;
  for (let i = 0; i + RUN <= levels.length; i++) if (runAt(i)) { first = i; break; }
  let last = -1;
  for (let i = levels.length - RUN; i >= 0; i--) if (runAt(i)) { last = i + RUN - 1; break; }
  if (first < 0 || last < 0) return null;

  // A sample covers the interval ending at its t, so voice began up to one interval earlier.
  const interval = first > 0 ? levels[first].t - levels[first - 1].t : levels[first].t;
  const startMs = Math.max(0, Math.round(levels[first].t - interval - padMs));
  const endMs = Math.min(durationMs, Math.round(levels[last].t + padMs));
  if (startMs < 300 && endMs > durationMs - 300) return null;
  return { startMs, endMs };
}
