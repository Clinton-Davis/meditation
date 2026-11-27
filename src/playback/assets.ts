import type { QueueAssets } from './queue';

// Lengths must match scripts/generate-audio.mjs.
export const queueAssets: QueueAssets = {
  bell: require('../../assets/audio/bell.mp3'),
  bellMs: 6000,
  silence: {
    1: require('../../assets/audio/silence-1s.mp3'),
    5: require('../../assets/audio/silence-5s.mp3'),
    10: require('../../assets/audio/silence-10s.mp3'),
    54: require('../../assets/audio/silence-54s.mp3'),
    60: require('../../assets/audio/silence-60s.mp3'),
    300: require('../../assets/audio/silence-300s.mp3'),
    900: require('../../assets/audio/silence-900s.mp3'),
  },
  gapSeconds: 5,
};

export const sampleTrack = {
  source: require('../../assets/audio/sample-track.mp3'),
  durationMs: 30_000,
};
