/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bellTimes, buildQueue, offsetOfTrack, type QueueAssets } from './queue.ts';
import { TIMER_MAX, middleBellCount, normalizeTimer, timerItem, timerTitle } from './timer.ts';

const assets: QueueAssets = {
  bell: 'bell',
  bellMs: 6000,
  silence: { 1: 's1', 5: 's5', 10: 's10', 54: 's54', 60: 's60', 300: 's300', 900: 's900' },
  gapSeconds: 5,
};

test('every length and every bell interval builds, with each bell exactly on time', () => {
  for (let minutes = 1; minutes <= TIMER_MAX; minutes++) {
    for (let interval = 0; interval < minutes; interval++) {
      const q = buildQueue([timerItem({ minutes, intervalMinutes: interval })], assets);
      const bellsAt = q.tracks.flatMap((t, i) => (t.source === 'bell' ? [offsetOfTrack(q, i) / 1000] : []));
      assert.deepEqual(bellsAt, bellTimes(minutes, interval || null), `${minutes} min every ${interval}`);
      assert.equal(q.totalMs, minutes * 60_000 + 6000);
    }
  }
});

test('settings are kept in range', () => {
  assert.deepEqual(normalizeTimer({ minutes: 0, intervalMinutes: 5 }), { minutes: 1, intervalMinutes: 0 });
  assert.deepEqual(normalizeTimer({ minutes: 999, intervalMinutes: 1 }), { minutes: 240, intervalMinutes: 1 });
  assert.deepEqual(normalizeTimer({ minutes: 10, intervalMinutes: 10 }), { minutes: 10, intervalMinutes: 0 });
  assert.deepEqual(normalizeTimer({ minutes: NaN, intervalMinutes: NaN }), { minutes: 20, intervalMinutes: 0 });
});

test('bells in between and titles', () => {
  assert.equal(middleBellCount({ minutes: 10, intervalMinutes: 1 }), 9);
  assert.equal(middleBellCount({ minutes: 60, intervalMinutes: 0 }), 0);
  assert.equal(middleBellCount({ minutes: 10, intervalMinutes: 3 }), 3);
  assert.equal(timerTitle({ minutes: 60, intervalMinutes: 0 }), '1 h timer');
  assert.equal(timerTitle({ minutes: 10, intervalMinutes: 1 }), '10 min, bell every minute');
  assert.equal(timerTitle({ minutes: 20, intervalMinutes: 5 }), '20 min, bell every 5 min');
});
