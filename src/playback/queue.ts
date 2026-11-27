// Turns a session into one flat audio queue (PRD section 4).
// Pure module: no React Native imports, so it runs under `node --test`.

export type Source = number | string;

export type QueueAssets = {
  bell: Source;
  bellMs: number;
  /** Bundled silent files keyed by length in seconds. */
  silence: Record<number, Source>;
  gapSeconds: number;
};

export type QueueInputItem =
  | { kind: 'audio'; title: string; source: Source; durationMs: number }
  | { kind: 'timer'; title: string; minutes: number; intervalMinutes: number | null };

export type Track = {
  source: Source;
  durationMs: number;
  label: string;
  itemIndex: number;
};

export type QueueItemSpan = {
  itemIndex: number;
  title: string;
  firstTrackIndex: number;
  trackCount: number;
  /** Includes the gap that follows the item, if any. */
  durationMs: number;
};

export type Queue = {
  tracks: Track[];
  spans: QueueItemSpan[];
  totalMs: number;
};

/** Fewest tracks that add up to `seconds`, largest files first. */
export function silenceParts(seconds: number, available: number[]): number[] {
  const sizes = [...available].sort((a, b) => b - a);
  const parts: number[] = [];
  let left = Math.round(seconds);
  for (const size of sizes) {
    while (left >= size) {
      parts.push(size);
      left -= size;
    }
  }
  if (left !== 0) throw new Error(`Cannot build ${seconds}s of silence from ${sizes.join(', ')}`);
  return parts;
}

/** Bell start times in seconds, ending with the end bell at `minutes`. */
export function bellTimes(minutes: number, intervalMinutes: number | null): number[] {
  const end = minutes * 60;
  const times = [0];
  if (intervalMinutes && intervalMinutes > 0) {
    // No interval bell at the same moment as the end bell (T1).
    for (let t = intervalMinutes * 60; t < end; t += intervalMinutes * 60) times.push(t);
  }
  times.push(end);
  return times;
}

export function buildQueue(items: QueueInputItem[], assets: QueueAssets): Queue {
  const sizes = Object.keys(assets.silence).map(Number);
  const tracks: Track[] = [];
  const spans: QueueItemSpan[] = [];

  const pushSilence = (seconds: number, label: string, itemIndex: number) => {
    for (const s of silenceParts(seconds, sizes)) {
      tracks.push({ source: assets.silence[s], durationMs: s * 1000, label, itemIndex });
    }
  };

  items.forEach((item, itemIndex) => {
    const firstTrackIndex = tracks.length;

    if (item.kind === 'audio') {
      tracks.push({ source: item.source, durationMs: item.durationMs, label: item.title, itemIndex });
    } else {
      const times = bellTimes(item.minutes, item.intervalMinutes);
      const bellSeconds = assets.bellMs / 1000;
      times.forEach((t, i) => {
        const isEnd = i === times.length - 1;
        tracks.push({
          source: assets.bell,
          durationMs: assets.bellMs,
          label: i === 0 ? 'Start bell' : isEnd ? 'End bell' : 'Interval bell',
          itemIndex,
        });
        if (!isEnd) {
          // Timing runs from bell start to bell start, so the bell's own length comes off the silence.
          const silence = times[i + 1] - t - bellSeconds;
          if (silence < 0) throw new Error(`Interval shorter than the bell (${bellSeconds}s)`);
          if (silence > 0) pushSilence(silence, 'Silence', itemIndex);
        }
      });
    }

    if (itemIndex < items.length - 1) pushSilence(assets.gapSeconds, 'Gap', itemIndex);

    const own = tracks.slice(firstTrackIndex);
    spans.push({
      itemIndex,
      title: item.title,
      firstTrackIndex,
      trackCount: own.length,
      durationMs: own.reduce((sum, tr) => sum + tr.durationMs, 0),
    });
  });

  return { tracks, spans, totalMs: tracks.reduce((sum, tr) => sum + tr.durationMs, 0) };
}

/** Span containing a queue track. */
export function spanForTrack(queue: Queue, trackIndex: number): QueueItemSpan | undefined {
  return queue.spans.find(
    (s) => trackIndex >= s.firstTrackIndex && trackIndex < s.firstTrackIndex + s.trackCount,
  );
}

/** Track index where the next session item starts, or null if on the last item. */
export function nextItemTrackIndex(queue: Queue, trackIndex: number): number | null {
  const span = spanForTrack(queue, trackIndex);
  if (!span) return null;
  const next = queue.spans[span.itemIndex + 1];
  return next ? next.firstTrackIndex : null;
}

/** Planned elapsed time at the start of a track. */
export function offsetOfTrack(queue: Queue, trackIndex: number): number {
  let ms = 0;
  for (let i = 0; i < trackIndex; i++) ms += queue.tracks[i].durationMs;
  return ms;
}
