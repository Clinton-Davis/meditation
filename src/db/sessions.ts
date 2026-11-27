// Sessions (PRD S1): named, ordered lists of library items and timers.
import { queueAssets } from '@/playback/assets';
import type { QueueInputItem } from '@/playback/queue';
import { normalizeTimer, timerItem, timerTitle, type TimerSettings } from '@/playback/timer';

import { db, newId } from './db';
import { audioUri, renumber } from './library';
import { notify } from './store';

export type Session = { id: string; name: string; createdAt: string };

export type SessionItem =
  | { id: string; position: number; type: 'audio'; audioId: string; title: string; durationMs: number; fileName: string }
  | { id: string; position: number; type: 'timer'; timer: TimerSettings; title: string; durationMs: number };

export type SessionSummary = Session & { itemCount: number; totalMs: number };

type ItemRow = {
  id: string;
  position: number;
  type: 'audio' | 'timer';
  audio_item_id: string | null;
  timer_minutes: number | null;
  interval_minutes: number | null;
  title: string | null;
  duration_ms: number | null;
  file_path: string | null;
};

const ITEM_SELECT = `
  SELECT i.id, i.position, i.type, i.audio_item_id, i.timer_minutes, i.interval_minutes,
         a.title, a.duration_ms, a.file_path, i.session_id
  FROM session_items i LEFT JOIN audio_items a ON a.id = i.audio_item_id`;

function toItem(r: ItemRow): SessionItem {
  if (r.type === 'audio') {
    return {
      id: r.id,
      position: r.position,
      type: 'audio',
      audioId: r.audio_item_id!,
      title: r.title ?? 'Missing audio',
      durationMs: r.duration_ms ?? 0,
      fileName: r.file_path ?? '',
    };
  }
  const timer = normalizeTimer({ minutes: r.timer_minutes ?? 10, intervalMinutes: r.interval_minutes ?? 0 });
  return {
    id: r.id,
    position: r.position,
    type: 'timer',
    timer,
    title: timerTitle(timer),
    // A timer lasts its length plus the end bell (T1).
    durationMs: timer.minutes * 60_000 + queueAssets.bellMs,
  };
}

/** Items plus the 5 s gaps between them (S1). */
export function totalMs(items: { durationMs: number }[]) {
  if (items.length === 0) return 0;
  return items.reduce((sum, i) => sum + i.durationMs, 0) + (items.length - 1) * queueAssets.gapSeconds * 1000;
}

export function listSessions(): SessionSummary[] {
  const sessions = db.getAllSync<{ id: string; name: string; created_at: string }>(
    'SELECT id, name, created_at FROM sessions ORDER BY name COLLATE NOCASE',
  );
  const rows = db.getAllSync<ItemRow & { session_id: string }>(`${ITEM_SELECT} ORDER BY i.position`);
  return sessions.map((s) => {
    const items = rows.filter((r) => r.session_id === s.id).map(toItem);
    return { id: s.id, name: s.name, createdAt: s.created_at, itemCount: items.length, totalMs: totalMs(items) };
  });
}

export function getSession(id: string): Session | null {
  const r = db.getFirstSync<{ id: string; name: string; created_at: string }>('SELECT id, name, created_at FROM sessions WHERE id = ?', id);
  return r ? { id: r.id, name: r.name, createdAt: r.created_at } : null;
}

export function getSessionItems(sessionId: string): SessionItem[] {
  return db.getAllSync<ItemRow>(`${ITEM_SELECT} WHERE i.session_id = ? ORDER BY i.position`, sessionId).map(toItem);
}

export function createSession(name: string): string {
  const id = newId();
  const now = new Date().toISOString();
  db.runSync('INSERT INTO sessions (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)', id, name.trim(), now, now);
  notify();
  return id;
}

const touch = (sessionId: string) =>
  db.runSync('UPDATE sessions SET updated_at = ? WHERE id = ?', new Date().toISOString(), sessionId);

export function renameSession(id: string, name: string) {
  db.runSync('UPDATE sessions SET name = ?, updated_at = ? WHERE id = ?', name.trim(), new Date().toISOString(), id);
  notify();
}

export function deleteSession(id: string) {
  db.runSync('DELETE FROM sessions WHERE id = ?', id);
  notify();
}

function nextPosition(sessionId: string) {
  const r = db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM session_items WHERE session_id = ?', sessionId);
  return r?.n ?? 0;
}

export function addAudioToSession(sessionId: string, audioId: string) {
  db.runSync(
    'INSERT INTO session_items (id, session_id, position, type, audio_item_id) VALUES (?, ?, ?, ?, ?)',
    newId(),
    sessionId,
    nextPosition(sessionId),
    'audio',
    audioId,
  );
  touch(sessionId);
  notify();
}

export function addTimerToSession(sessionId: string, settings: TimerSettings) {
  const t = normalizeTimer(settings);
  db.runSync(
    'INSERT INTO session_items (id, session_id, position, type, timer_minutes, interval_minutes) VALUES (?, ?, ?, ?, ?, ?)',
    newId(),
    sessionId,
    nextPosition(sessionId),
    'timer',
    t.minutes,
    t.intervalMinutes || null,
  );
  touch(sessionId);
  notify();
}

export function getTimerItem(itemId: string): TimerSettings | null {
  const r = db.getFirstSync<{ timer_minutes: number; interval_minutes: number | null }>(
    "SELECT timer_minutes, interval_minutes FROM session_items WHERE id = ? AND type = 'timer'",
    itemId,
  );
  return r ? normalizeTimer({ minutes: r.timer_minutes, intervalMinutes: r.interval_minutes ?? 0 }) : null;
}

export function updateTimerItem(sessionId: string, itemId: string, settings: TimerSettings) {
  const t = normalizeTimer(settings);
  db.runSync('UPDATE session_items SET timer_minutes = ?, interval_minutes = ? WHERE id = ?', t.minutes, t.intervalMinutes || null, itemId);
  touch(sessionId);
  notify();
}

export function removeSessionItem(sessionId: string, itemId: string) {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM session_items WHERE id = ?', itemId);
    renumber(sessionId);
    touch(sessionId);
  });
  notify();
}

export function reorderSessionItems(sessionId: string, orderedIds: string[]) {
  db.withTransactionSync(() => {
    orderedIds.forEach((id, i) => db.runSync('UPDATE session_items SET position = ? WHERE id = ? AND session_id = ?', i, id, sessionId));
    touch(sessionId);
  });
  notify();
}

/** Session items as player input. Files are resolved now, so a playing queue keeps working (S2). */
export function toQueueItems(items: SessionItem[]): QueueInputItem[] {
  return items.map((i) =>
    i.type === 'audio'
      ? { kind: 'audio', title: i.title, source: audioUri(i.fileName), durationMs: i.durationMs }
      : timerItem(i.timer),
  );
}
