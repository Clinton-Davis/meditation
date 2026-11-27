// Library (PRD L1, L3): imported MP3s copied into app storage, with title and duration.
import { createAudioPlayer } from 'expo-audio';
import { getDocumentAsync } from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';

import { trimAudio } from '../../modules/stillora-alarm';

import { db, newId } from './db';
import { notify } from './store';

export type AudioItem = {
  id: string;
  title: string;
  source: 'import' | 'recording';
  /** File name inside the app's audio folder (not a full path: the folder can move between app updates). */
  fileName: string;
  durationMs: number;
  /** Recordings only: the text read while recording. */
  script: string | null;
  createdAt: string;
};

type Row = {
  id: string;
  title: string;
  source: string;
  file_path: string;
  duration_ms: number;
  script: string | null;
  created_at: string;
};

const toItem = (r: Row): AudioItem => ({
  id: r.id,
  title: r.title,
  source: r.source as AudioItem['source'],
  fileName: r.file_path,
  durationMs: r.duration_ms,
  script: r.script,
  createdAt: r.created_at,
});

function audioDir() {
  const dir = new Directory(Paths.document, 'audio');
  dir.create({ idempotent: true });
  return dir;
}

export function audioUri(fileName: string) {
  return new File(audioDir(), fileName).uri;
}

export function listAudio(): AudioItem[] {
  return db.getAllSync<Row>('SELECT * FROM audio_items ORDER BY title COLLATE NOCASE').map(toItem);
}

export function getAudio(id: string): AudioItem | null {
  const r = db.getFirstSync<Row>('SELECT * FROM audio_items WHERE id = ?', id);
  return r ? toItem(r) : null;
}

/** Loads the file in a throwaway player to read its length. 0 if it can't be played. */
export function probeDurationMs(uri: string): Promise<number> {
  return new Promise((resolve) => {
    const player = createAudioPlayer({ uri });
    let done = false;
    const finish = (ms: number) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      sub.remove();
      player.remove();
      resolve(ms);
    };
    const sub = player.addListener('playbackStatusUpdate', (s) => {
      if (s.isLoaded && s.duration > 0) finish(Math.round(s.duration * 1000));
    });
    const timer = setTimeout(() => finish(player.isLoaded && player.duration > 0 ? Math.round(player.duration * 1000) : 0), 10_000);
  });
}

const stripExtension = (name: string) => name.replace(/\.[^.]+$/, '');

/** Opens the file picker; copies each chosen file into app storage. */
export async function importAudio(): Promise<{ added: number; failed: string[] }> {
  const result = await getDocumentAsync({ type: 'audio/*', multiple: true, copyToCacheDirectory: true });
  if (result.canceled) return { added: 0, failed: [] };

  let added = 0;
  const failed: string[] = [];
  for (const asset of result.assets) {
    const id = newId();
    const ext = asset.name.match(/\.([a-z0-9]{1,5})$/i)?.[1]?.toLowerCase() ?? 'mp3';
    const fileName = `${id}.${ext}`;
    const dest = new File(audioDir(), fileName);
    try {
      new File(asset.uri).copySync(dest);
      const durationMs = await probeDurationMs(dest.uri);
      if (!durationMs) throw new Error('not playable');
      const now = new Date().toISOString();
      db.runSync(
        'INSERT INTO audio_items (id, title, source, file_path, duration_ms, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        id,
        stripExtension(asset.name),
        'import',
        fileName,
        durationMs,
        now,
        now,
      );
      added++;
    } catch {
      if (dest.exists) dest.delete();
      failed.push(asset.name);
    }
  }
  notify();
  return { added, failed };
}

export function renameAudio(id: string, title: string) {
  db.runSync('UPDATE audio_items SET title = ?, updated_at = ? WHERE id = ?', title.trim(), new Date().toISOString(), id);
  notify();
}

/** Sessions that include this item, for the delete warning. */
export function sessionsUsing(audioId: string): { id: string; name: string }[] {
  return db.getAllSync<{ id: string; name: string }>(
    `SELECT DISTINCT s.id, s.name FROM sessions s
     JOIN session_items i ON i.session_id = s.id
     WHERE i.audio_item_id = ? ORDER BY s.name COLLATE NOCASE`,
    audioId,
  );
}

/** Deletes the item, removes it from every session (cascade), and deletes its file. */
export function deleteAudio(id: string) {
  const item = getAudio(id);
  if (!item) return;
  db.withTransactionSync(() => {
    const affected = sessionsUsing(id);
    db.runSync('DELETE FROM audio_items WHERE id = ?', id);
    for (const s of affected) renumber(s.id);
  });
  const file = new File(audioDir(), item.fileName);
  if (file.exists) file.delete();
  notify();
}

/** Positions 0..n-1 with no gaps, after a delete. */
export function renumber(sessionId: string) {
  const ids = db.getAllSync<{ id: string }>('SELECT id FROM session_items WHERE session_id = ? ORDER BY position', sessionId);
  ids.forEach((r, i) => db.runSync('UPDATE session_items SET position = ? WHERE id = ?', i, r.id));
}

export type SaveRecording = {
  /** Set when re-recording an existing item: its file is replaced, so every session using it gets the new take. */
  id?: string;
  title: string;
  script: string;
  /** The raw take from the recorder (temporary file). */
  tempUri: string;
  /** Part to keep; null keeps the whole take. */
  trim: { startMs: number; endMs: number } | null;
  /** Old files still in a playing queue are left in place (S2: a playing session keeps its queue). */
  isInUse?: (uri: string) => boolean;
};

/** Stores a recording in app storage (trimmed if asked) and adds or updates its library item. */
export async function saveRecording(r: SaveRecording): Promise<string> {
  const ext = r.tempUri.match(/\.([a-z0-9]{1,5})$/i)?.[1]?.toLowerCase() ?? 'm4a';
  const fileName = `${newId()}.${ext}`;
  const dest = new File(audioDir(), fileName);
  try {
    if (r.trim) {
      try {
        await trimAudio(r.tempUri, dest.uri, r.trim.startMs, r.trim.endMs);
      } catch {
        // Keep the whole take rather than lose it (L2: if no clean cut, keep as is).
        if (dest.exists) dest.delete();
        new File(r.tempUri).copySync(dest);
      }
    } else {
      new File(r.tempUri).copySync(dest);
    }
    const durationMs = await probeDurationMs(dest.uri);
    if (!durationMs) throw new Error('The recording could not be read back.');

    const now = new Date().toISOString();
    const old = r.id ? getAudio(r.id) : null;
    const id = old?.id ?? newId();
    if (old) {
      db.runSync(
        'UPDATE audio_items SET title = ?, file_path = ?, duration_ms = ?, script = ?, updated_at = ? WHERE id = ?',
        r.title.trim(),
        fileName,
        durationMs,
        r.script,
        now,
        id,
      );
      const oldFile = new File(audioDir(), old.fileName);
      if (oldFile.exists && !r.isInUse?.(oldFile.uri)) oldFile.delete();
    } else {
      db.runSync(
        'INSERT INTO audio_items (id, title, source, file_path, duration_ms, script, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        id,
        r.title.trim(),
        'recording',
        fileName,
        durationMs,
        r.script,
        now,
        now,
      );
    }
    notify();
    return id;
  } catch (e) {
    if (dest.exists) dest.delete();
    throw e;
  } finally {
    const temp = new File(r.tempUri);
    if (temp.exists) temp.delete();
  }
}

/** Saves an edited script (and title) without recording again. */
export function updateRecordingText(id: string, title: string, script: string) {
  db.runSync('UPDATE audio_items SET title = ?, script = ?, updated_at = ? WHERE id = ?', title.trim(), script, new Date().toISOString(), id);
  notify();
}
