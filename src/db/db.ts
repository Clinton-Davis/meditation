// On-device SQLite store (PRD section 3). One database, migrated by PRAGMA user_version.
import { openDatabaseSync } from 'expo-sqlite';

export const db = openDatabaseSync('stillora.db');

const migrations: string[] = [
  // 1: full v1 data model, so later phases add screens, not tables.
  `
  CREATE TABLE audio_items (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    source TEXT NOT NULL,
    file_path TEXT NOT NULL,
    duration_ms INTEGER NOT NULL,
    script TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE sessions (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    reminder_enabled INTEGER NOT NULL DEFAULT 0,
    reminder_time TEXT,
    notification_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE session_items (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    type TEXT NOT NULL,
    audio_item_id TEXT REFERENCES audio_items(id) ON DELETE CASCADE,
    timer_minutes INTEGER,
    interval_minutes INTEGER
  );
  CREATE INDEX session_items_session ON session_items(session_id, position);
  CREATE TABLE session_logs (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT,
    session_name TEXT NOT NULL,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    planned_ms INTEGER NOT NULL,
    actual_ms INTEGER NOT NULL DEFAULT 0,
    completed INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
  // 2: morning alarms (replaces the per-session reminder fields, which stay unused).
  `
  CREATE TABLE alarms (
    id TEXT PRIMARY KEY NOT NULL,
    hour INTEGER NOT NULL,
    minute INTEGER NOT NULL,
    days INTEGER NOT NULL,
    session_id TEXT REFERENCES sessions(id) ON DELETE SET NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );
  `,
];

export function migrate() {
  db.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = db.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  const from = row?.user_version ?? 0;
  for (let v = from; v < migrations.length; v++) {
    db.withTransactionSync(() => {
      db.execSync(migrations[v]);
      db.execSync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}

export function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export function getSetting<T>(key: string, fallback: T): T {
  const row = db.getFirstSync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

export function setSetting(key: string, value: unknown) {
  db.runSync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    JSON.stringify(value),
  );
}
