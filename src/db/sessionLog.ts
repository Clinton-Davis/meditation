// Session log (PRD S3): row inserted at start, updated as the session runs and when it ends.
import { db, newId } from './db';

export function startLog(sessionId: string | null, sessionName: string, plannedMs: number): string {
  const id = newId();
  db.runSync(
    'INSERT INTO session_logs (id, session_id, session_name, started_at, planned_ms) VALUES (?, ?, ?, ?, ?)',
    id,
    sessionId,
    sessionName,
    new Date().toISOString(),
    Math.round(plannedMs),
  );
  return id;
}

/** Last known position, so a killed session can be fixed up on the next launch. */
export function updateLogProgress(id: string, actualMs: number) {
  db.runSync('UPDATE session_logs SET actual_ms = ? WHERE id = ?', Math.round(actualMs), id);
}

export function finishLog(id: string, actualMs: number, completed: boolean) {
  db.runSync(
    'UPDATE session_logs SET ended_at = ?, actual_ms = ?, completed = ? WHERE id = ?',
    new Date().toISOString(),
    Math.round(actualMs),
    completed ? 1 : 0,
    id,
  );
}

/** Rows never closed (app killed mid-session): end time = start + last known progress. */
export function fixUpOpenLogs() {
  const open = db.getAllSync<{ id: string; started_at: string; actual_ms: number }>(
    'SELECT id, started_at, actual_ms FROM session_logs WHERE ended_at IS NULL',
  );
  for (const row of open) {
    const ended = new Date(new Date(row.started_at).getTime() + row.actual_ms).toISOString();
    db.runSync('UPDATE session_logs SET ended_at = ? WHERE id = ?', ended, row.id);
  }
}
