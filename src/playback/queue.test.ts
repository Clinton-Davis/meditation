/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bellTimes,
  buildQueue,
  nextItemTrackIndex,
  offsetOfTrack,
  silenceParts,
  type QueueAssets,
} from './queue.ts';

const assets: QueueAssets = {
  bell: 'bell',
  bellMs: 6000,
  silence: { 1: 's1', 5: 's5', 10: 's10', 54: 's54', 60: 's60', 300: 's300', 900: 's900' },
  gapSeconds: 5,
};
const sizes = [1, 5, 10, 54, 60, 300, 900];

test('silence uses the fewest files', () => {
  // interval minus the 6 s bell
  assert.deepEqual(silenceParts(294, sizes), [60, 60, 60, 60, 54]);
  assert.deepEqual(silenceParts(1194, sizes), [900, 60, 60, 60, 60, 54]);
  assert.deepEqual(silenceParts(5, sizes), [5]);
  assert.deepEqual(silenceParts(0, sizes), []);
});

test('no interval bell on top of the end bell', () => {
  assert.deepEqual(bellTimes(20, 5), [0, 300, 600, 900, 1200]);
  assert.deepEqual(bellTimes(20, 7), [0, 420, 840, 1200]);
  assert.deepEqual(bellTimes(20, null), [0, 1200]);
  assert.deepEqual(bellTimes(2, 5), [0, 120]);
});

test('timer lasts its minutes plus one end bell', () => {
  const q = buildQueue([{ kind: 'timer', title: 'T', minutes: 20, intervalMinutes: 5 }], assets);
  assert.equal(q.totalMs, 20 * 60_000 + 6000);
  const bells = q.tracks.filter((t) => t.source === 'bell');
  assert.equal(bells.length, 5);
  // each interval bell starts exactly on the 5-minute mark
  const bellStarts = q.tracks
    .map((t, i) => (t.source === 'bell' ? offsetOfTrack(q, i) : -1))
    .filter((ms) => ms >= 0);
  assert.deepEqual(bellStarts, [0, 300_000, 600_000, 900_000, 1_200_000]);
});

test('phase 0 queue: spans, gaps and item skip', () => {
  const q = buildQueue(
    [
      { kind: 'audio', title: 'Sample', source: 'mp3', durationMs: 30_000 },
      { kind: 'timer', title: '2 min', minutes: 2, intervalMinutes: null },
      { kind: 'timer', title: '20 min', minutes: 20, intervalMinutes: 5 },
    ],
    assets,
  );
  assert.equal(q.spans.length, 3);
  assert.equal(q.tracks[1].label, 'Gap');
  assert.equal(q.spans[0].trackCount, 2); // track + gap
  assert.equal(q.spans[0].durationMs, 35_000);
  // skipping from anywhere inside an item lands on the next item's first track
  const last = q.spans[1].firstTrackIndex + q.spans[1].trackCount - 1;
  assert.equal(nextItemTrackIndex(q, q.spans[1].firstTrackIndex), q.spans[2].firstTrackIndex);
  assert.equal(nextItemTrackIndex(q, last), q.spans[2].firstTrackIndex);
  assert.equal(nextItemTrackIndex(q, q.tracks.length - 1), null);
  assert.equal(q.totalMs, 35_000 + (120_000 + 6000 + 5000) + (1_200_000 + 6000));
});
