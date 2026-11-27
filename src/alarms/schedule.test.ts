/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EVERY_DAY, WEEKDAYS, WEEKENDS, daysLabel, nextRing, toggleDay, untilLabel } from './schedule.ts';

// 2026-11-11 is a Wednesday.
const wed0600 = new Date(2026, 10, 11, 6, 0);
const fri2300 = new Date(2026, 10, 13, 23, 0);

test('next ring: later today, tomorrow, and skipping days off', () => {
  assert.deepEqual(nextRing(6, 30, WEEKDAYS, wed0600), new Date(2026, 10, 11, 6, 30));
  assert.deepEqual(nextRing(5, 30, WEEKDAYS, wed0600), new Date(2026, 10, 12, 5, 30));
  // Friday night, weekdays only: next is Monday.
  assert.deepEqual(nextRing(6, 30, WEEKDAYS, fri2300), new Date(2026, 10, 16, 6, 30));
  assert.deepEqual(nextRing(8, 0, WEEKENDS, fri2300), new Date(2026, 10, 14, 8, 0));
  // Exactly now does not count; the same time next week does.
  assert.deepEqual(nextRing(6, 0, 1 << 2, wed0600), new Date(2026, 10, 18, 6, 0));
  assert.equal(nextRing(6, 0, 0, wed0600), null);
});

test('day labels', () => {
  assert.equal(daysLabel(EVERY_DAY), 'Every day');
  assert.equal(daysLabel(WEEKDAYS), 'Weekdays');
  assert.equal(daysLabel(WEEKENDS), 'Weekends');
  assert.equal(daysLabel(toggleDay(WEEKDAYS, 4)), 'Mon, Tue, Wed, Thu');
});

test('time until', () => {
  assert.equal(untilLabel(new Date(2026, 10, 11, 6, 25), wed0600), 'in 25 min');
  assert.equal(untilLabel(new Date(2026, 10, 11, 14, 12), wed0600), 'in 8 h 12 min');
  assert.equal(untilLabel(new Date(2026, 10, 13, 6, 0), wed0600), 'in 2 days');
});
