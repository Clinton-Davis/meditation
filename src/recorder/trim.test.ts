/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findTrim, type Level } from './trim.ts';

/** 100 ms samples: `quiet` dB except voice between the given seconds. */
function take(seconds: number, voice: [number, number][], quiet = -55, loud = -18): Level[] {
  const out: Level[] = [];
  for (let t = 100; t <= seconds * 1000; t += 100) {
    const s = t / 1000;
    out.push({ t, db: voice.some(([a, b]) => s > a && s <= b) ? loud : quiet });
  }
  return out;
}

test('cuts long silences, keeping 2 s either side of the voice', () => {
  // 6 s silence, voice 6–40 s, 10 s silence.
  assert.deepEqual(findTrim(take(50, [[6, 40]]), 50_000), { startMs: 4000, endMs: 42_000 });
});

test('keeps everything when the voice starts and ends near the edges', () => {
  assert.equal(findTrim(take(20, [[1, 19]]), 20_000), null);
});

test('only trims the side that has silence', () => {
  assert.deepEqual(findTrim(take(30, [[0.5, 20]]), 30_000), { startMs: 0, endMs: 22_000 });
});

test('keeps everything when there is no clear difference between voice and silence', () => {
  assert.equal(findTrim(take(30, [[5, 25]], -30, -22), 30_000), null);
});

test('a single click at the end is not voice', () => {
  const levels = take(40, [[5, 25]]);
  levels[levels.length - 2].db = -10; // tap on Stop
  assert.deepEqual(findTrim(levels, 40_000), { startMs: 3000, endMs: 27_000 });
});

test('pauses inside the reading are kept', () => {
  assert.deepEqual(findTrim(take(60, [[8, 20], [35, 50]]), 60_000), { startMs: 6000, endMs: 52_000 });
});
