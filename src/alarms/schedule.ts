// Alarm repeat days and next ring time. Pure, unit-tested; same rule as AlarmScheduler.kt.

/** Bit 0 = Monday … bit 6 = Sunday. */
export const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAYS = 0b0011111;
export const WEEKENDS = 0b1100000;
export const EVERY_DAY = 0b1111111;

export const hasDay = (days: number, i: number) => (days & (1 << i)) !== 0;
export const toggleDay = (days: number, i: number) => days ^ (1 << i);

/** Monday-first index of a Date's weekday. */
const weekday = (d: Date) => (d.getDay() + 6) % 7;

export function nextRing(hour: number, minute: number, days: number, now: Date): Date | null {
  if ((days & EVERY_DAY) === 0) return null;
  for (let offset = 0; offset <= 7; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, minute, 0, 0);
    if (d.getTime() <= now.getTime()) continue;
    if (hasDay(days, weekday(d))) return d;
  }
  return null;
}

export function daysLabel(days: number) {
  const d = days & EVERY_DAY;
  if (d === EVERY_DAY) return 'Every day';
  if (d === WEEKDAYS) return 'Weekdays';
  if (d === WEEKENDS) return 'Weekends';
  if (d === 0) return 'No days';
  return DAY_NAMES.filter((_, i) => hasDay(d, i)).join(', ');
}

export const fmtTime = (hour: number, minute: number) =>
  `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

/** "in 8 h 12 min", "in 25 min", "in 2 days". */
export function untilLabel(next: Date, now: Date) {
  const mins = Math.round((next.getTime() - now.getTime()) / 60_000);
  if (mins < 1) return 'in under a minute';
  if (mins < 60) return `in ${mins} min`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `in ${h} h${mins % 60 ? ` ${mins % 60} min` : ''}`;
  const days = Math.round(h / 24);
  return `in ${days} ${days === 1 ? 'day' : 'days'}`;
}
