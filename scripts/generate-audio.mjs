// Generates the bundled bell and silence MP3s into assets/audio.
// Run with: npm run gen:audio
import fs from 'node:fs';
import path from 'node:path';
import * as lamejs from '@breezystack/lamejs';

const outDir = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'assets', 'audio');
fs.mkdirSync(outDir, { recursive: true });

function encode(samples, sampleRate, kbps, file, dir = outDir) {
  const encoder = new lamejs.Mp3Encoder(1, sampleRate, kbps);
  const block = 1152;
  const chunks = [];
  for (let i = 0; i < samples.length; i += block) {
    const buf = encoder.encodeBuffer(samples.subarray(i, i + block));
    if (buf.length) chunks.push(Buffer.from(buf));
  }
  const end = encoder.flush();
  if (end.length) chunks.push(Buffer.from(end));
  const data = Buffer.concat(chunks);
  fs.writeFileSync(path.join(dir, file), data);
  console.log(`${file}  ${(samples.length / sampleRate).toFixed(1)} s  ${(data.length / 1024).toFixed(0)} KB`);
}

// Singing-bowl style bell: inharmonic partials, each with its own decay.
function bell(seconds = 6, sampleRate = 44100, gain = 0.35) {
  const n = Math.round(seconds * sampleRate);
  const out = new Int16Array(n);
  const base = 220;
  const partials = [
    { ratio: 1.0, amp: 1.0, decay: 1.6 },
    { ratio: 2.71, amp: 0.55, decay: 1.1 },
    { ratio: 5.12, amp: 0.3, decay: 0.7 },
    { ratio: 8.33, amp: 0.15, decay: 0.45 },
  ];
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const attack = Math.min(1, t / 0.008);
    let v = 0;
    for (const p of partials) {
      // slight beating between two close frequencies gives the bowl "wobble"
      const f = base * p.ratio;
      v += p.amp * Math.exp(-t / p.decay) *
        (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * (f + 1.3) * t));
    }
    const fadeOut = Math.min(1, (seconds - t) / 0.3);
    out[i] = Math.max(-32767, Math.min(32767, Math.round(v * attack * fadeOut * gain * 32767 / 1.5)));
  }
  return out;
}

// Placeholder "guided" track for the Phase 0 test: a soft 30 s drone.
function drone(seconds = 30, sampleRate = 44100) {
  const n = Math.round(seconds * sampleRate);
  const out = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const env = Math.min(1, t / 2, (seconds - t) / 2);
    const v = Math.sin(2 * Math.PI * 110 * t) + 0.4 * Math.sin(2 * Math.PI * 165 * t) +
      0.2 * Math.sin(2 * Math.PI * 220.5 * t);
    out[i] = Math.round(v * env * 0.15 * 32767);
  }
  return out;
}

// Every bundled file uses one sample rate: on Android each change of rate between
// queue tracks costs ~0.3 s (measured in the Phase 0 full test). LAME drops low-bitrate
// mono to 22.05 kHz anyway, and that is plenty for a bell.
const SAMPLE_RATE = 22050;
const BELL_SECONDS = 6;
encode(bell(BELL_SECONDS, SAMPLE_RATE), SAMPLE_RATE, 64, 'bell.mp3');
encode(drone(30, SAMPLE_RATE), SAMPLE_RATE, 64, 'sample-track.mp3');

// Silence lengths must match queueAssets.silence in src/playback/assets.ts.
// 60 - BELL_SECONDS lets a whole-minute interval after a bell be built from few files.
for (const s of [1, 5, 10, 60 - BELL_SECONDS, 60, 300, 900]) {
  encode(new Int16Array(s * SAMPLE_RATE), SAMPLE_RATE, 32, `silence-${s}s.mp3`);
}

// Alarm bell for the native alarm module (Android res/raw). Same bell, louder: the alarm's own
// escalation sets the volume, starting very quiet (modules/stillora-alarm AlarmBells.kt).
const rawDir = path.join(outDir, '..', '..', 'modules', 'stillora-alarm', 'android', 'src', 'main', 'res', 'raw');
fs.mkdirSync(rawDir, { recursive: true });
// 0.5 puts the peak just under full scale (measured peak of the unscaled bell is ~2.8).
encode(bell(BELL_SECONDS, SAMPLE_RATE, 0.5), SAMPLE_RATE, 64, 'stillora_alarm_bell.mp3', rawDir);
