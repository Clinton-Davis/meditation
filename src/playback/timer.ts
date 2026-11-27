// Timer settings (PRD T1). Pure module, unit-tested.
import { bellTimes, type QueueInputItem } from './queue.ts';

export const TIMER_MIN = 1;
export const TIMER_MAX = 240;

export type TimerSettings = {
  minutes: number;
  /** Minutes between bells; 0 = no bells between the start and end bells. */
  intervalMinutes: number;
};

export const DEFAULT_TIMER: TimerSettings = { minutes: 20, intervalMinutes: 0 };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));

/** Keeps settings in range. An interval as long as the timer would give no bells, so it becomes 0. */
export function normalizeTimer(s: TimerSettings): TimerSettings {
  const minutes = clamp(Number.isFinite(s.minutes) ? s.minutes : DEFAULT_TIMER.minutes, TIMER_MIN, TIMER_MAX);
  let interval = Number.isFinite(s.intervalMinutes) ? Math.max(0, Math.round(s.intervalMinutes)) : 0;
  if (interval >= minutes) interval = 0;
  return { minutes, intervalMinutes: interval };
}

/** Largest interval that still gives at least one bell in between. */
export function maxInterval(minutes: number) {
  return Math.max(0, minutes - 1);
}

/** Number of bells between the start and end bells. */
export function middleBellCount(s: TimerSettings) {
  return bellTimes(s.minutes, s.intervalMinutes || null).length - 2;
}

export function timerTitle(s: TimerSettings) {
  const length = s.minutes >= 60 && s.minutes % 60 === 0 ? `${s.minutes / 60} h` : `${s.minutes} min`;
  if (!s.intervalMinutes) return `${length} timer`;
  return `${length}, bell every ${s.intervalMinutes === 1 ? 'minute' : `${s.intervalMinutes} min`}`;
}

export function timerItem(s: TimerSettings): QueueInputItem {
  const n = normalizeTimer(s);
  return { kind: 'timer', title: timerTitle(n), minutes: n.minutes, intervalMinutes: n.intervalMinutes || null };
}
