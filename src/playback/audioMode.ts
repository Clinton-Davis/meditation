import { setAudioModeAsync } from 'expo-audio';

/**
 * The app's one audio mode. Always set all of it: on Android, setAudioModeAsync treats a missing
 * field as off, so a partial call (e.g. just allowsRecording) would turn off background playback
 * and sessions would stop when the phone locks.
 * doNotMix + background playback are required for lock-screen playback over ~3 min (Phase 0).
 */
export function setAppAudioMode({ recording = false } = {}) {
  return setAudioModeAsync({
    playsInSilentMode: true,
    interruptionMode: 'doNotMix',
    shouldPlayInBackground: true,
    allowsRecording: recording,
  });
}
