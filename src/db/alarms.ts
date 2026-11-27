// Morning alarms: time, repeat days, and the session the alarm starts.
import * as Linking from 'expo-linking';

import { setNativeAlarms } from '../../modules/stillora-alarm';

import { db, newId } from './db';
import { notify } from './store';

export type Alarm = {
  id: string;
  hour: number;
  minute: number;
  /** Bit 0 = Monday … bit 6 = Sunday. */
  days: number;
  sessionId: string | null;
  sessionName: string | null;
  enabled: boolean;
};

export type AlarmInput = Pick<Alarm, 'hour' | 'minute' | 'days' | 'sessionId'>;

type Row = {
  id: string;
  hour: number;
  minute: number;
  days: number;
  session_id: string | null;
  session_name: string | null;
  enabled: number;
};

const toAlarm = (r: Row): Alarm => ({
  id: r.id,
  hour: r.hour,
  minute: r.minute,
  days: r.days,
  sessionId: r.session_id,
  sessionName: r.session_name,
  enabled: r.enabled === 1,
});

const SELECT = `SELECT a.*, s.name AS session_name FROM alarms a LEFT JOIN sessions s ON s.id = a.session_id`;

export function listAlarms(): Alarm[] {
  return db.getAllSync<Row>(`${SELECT} ORDER BY a.hour, a.minute`).map(toAlarm);
}

export function getAlarm(id: string): Alarm | null {
  const r = db.getFirstSync<Row>(`${SELECT} WHERE a.id = ?`, id);
  return r ? toAlarm(r) : null;
}

export function createAlarm(a: AlarmInput): string {
  const id = newId();
  db.runSync(
    'INSERT INTO alarms (id, hour, minute, days, session_id, enabled, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)',
    id,
    a.hour,
    a.minute,
    a.days,
    a.sessionId,
    new Date().toISOString(),
  );
  notify();
  return id;
}

export function updateAlarm(id: string, a: AlarmInput) {
  db.runSync(
    'UPDATE alarms SET hour = ?, minute = ?, days = ?, session_id = ?, enabled = 1 WHERE id = ?',
    a.hour,
    a.minute,
    a.days,
    a.sessionId,
    id,
  );
  notify();
}

export function setAlarmEnabled(id: string, enabled: boolean) {
  db.runSync('UPDATE alarms SET enabled = ? WHERE id = ?', enabled ? 1 : 0, id);
  notify();
}

export function deleteAlarm(id: string) {
  db.runSync('DELETE FROM alarms WHERE id = ?', id);
  notify();
}

/** Link the alarm notification opens: the alarm screen for this alarm. */
export function alarmUrl(id: string) {
  return Linking.createURL('alarm', { queryParams: { id } });
}

/** An alarm only rings if it's on, has days, and still has a session to start. */
export const canRing = (a: Alarm) => a.enabled && a.days !== 0 && !!a.sessionId;

/** Hands the current alarms to the native scheduler. Called after every database change. */
export function syncAlarms() {
  setNativeAlarms(
    listAlarms()
      .filter(canRing)
      .map((a) => ({
        id: a.id,
        hour: a.hour,
        minute: a.minute,
        days: a.days,
        url: alarmUrl(a.id),
        title: a.sessionName ?? 'Stillora',
      })),
  );
}
