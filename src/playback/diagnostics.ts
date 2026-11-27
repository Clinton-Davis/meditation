// Playback diagnostics: an append-only log on disk, so track changes and timing drift that
// happen while the screen is locked (or before the app is killed) can be read afterwards.
// Shown and shared from the Playback tests screen.
import { File, Paths } from 'expo-file-system';

// Same file as Phase 0, so earlier test runs stay readable.
const file = new File(Paths.document, 'phase0-log.txt');
const listeners = new Set<() => void>();

function stamp(d = new Date()) {
  return d.toTimeString().slice(0, 8) + '.' + String(d.getMilliseconds()).padStart(3, '0');
}

export async function logEvent(message: string) {
  try {
    if (!file.exists) file.create();
    await file.write(`${stamp()}  ${message}\n`, { append: true });
  } catch {
    // Diagnostics must never stop playback.
  }
  listeners.forEach((l) => l());
}

export function readLog(): string[] {
  if (!file.exists) return [];
  return file.textSync().trim().split('\n').filter(Boolean);
}

export function clearLog() {
  if (file.exists) file.delete();
  listeners.forEach((l) => l());
}

export function onLogChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
