// JS face of the native module folder (android/): alarms (StilloraAlarm), recorder trimming (StilloraAudio), quiet mode (StilloraQuiet).
// Optional, so builds made before these existed still run: the `...Available` flags say what this build has.
import { requireOptionalNativeModule } from 'expo';

export type AlarmPermissions = { notifications: boolean; exactAlarms: boolean; fullScreen: boolean };
export type NativeAlarm = { id: string; hour: number; minute: number; days: number; url: string; title: string };

type Native = {
  setAlarms(json: string): void;
  ringIn(seconds: number, id: string, url: string, title: string): void;
  stopRinging(): void;
  getRingingId(): string | null;
  getPermissions(): AlarmPermissions;
  requestNotificationPermission(): Promise<unknown>;
  openSettings(kind: keyof AlarmPermissions): void;
  setShowOverLockScreen(on: boolean): void;
};

const native = requireOptionalNativeModule<Native>('StilloraAlarm');

export const alarmsAvailable = native != null;

export function setNativeAlarms(alarms: NativeAlarm[]) {
  native?.setAlarms(JSON.stringify(alarms));
}

export function ringIn(seconds: number, alarm: Pick<NativeAlarm, 'id' | 'url' | 'title'>) {
  native?.ringIn(seconds, alarm.id, alarm.url, alarm.title);
}

export function stopRinging() {
  native?.stopRinging();
}

export function getRingingId(): string | null {
  return native?.getRingingId() ?? null;
}

export function getAlarmPermissions(): AlarmPermissions {
  return native?.getPermissions() ?? { notifications: true, exactAlarms: true, fullScreen: true };
}

export async function requestNotificationPermission() {
  await native?.requestNotificationPermission();
}

export function openAlarmSettings(kind: keyof AlarmPermissions) {
  native?.openSettings(kind);
}

export function setShowOverLockScreen(on: boolean) {
  native?.setShowOverLockScreen(on);
}

// Recorder helpers (StilloraAudioModule.kt), in the same native folder.
type NativeAudio = { trimAudio(inputUri: string, outputUri: string, startMs: number, endMs: number): Promise<number> };
const nativeAudio = requireOptionalNativeModule<NativeAudio>('StilloraAudio');

export const trimAvailable = nativeAudio != null;

/** Writes startMs..endMs of an M4A into outputUri without re-encoding. Returns the kept length in ms. */
export function trimAudio(inputUri: string, outputUri: string, startMs: number, endMs: number): Promise<number> {
  if (!nativeAudio) return Promise.reject(new Error('Trimming needs the new app build'));
  return nativeAudio.trimAudio(inputUri, outputUri, startMs, endMs);
}

// Quiet mode (StilloraQuietModule.kt): Do Not Disturb while a session plays.
type NativeQuiet = { hasAccess(): boolean; openAccessSettings(): void; setQuiet(on: boolean): boolean };
const nativeQuiet = requireOptionalNativeModule<NativeQuiet>('StilloraQuiet');

export const quietAvailable = nativeQuiet != null;

export function hasDndAccess(): boolean {
  return nativeQuiet?.hasAccess() ?? false;
}

export function openDndAccessSettings() {
  nativeQuiet?.openAccessSettings();
}

/** Turns the app's Do Not Disturb rule on or off. False if there's no access, or on old builds. */
export function setDnd(on: boolean): boolean {
  return nativeQuiet?.setQuiet(on) ?? false;
}
