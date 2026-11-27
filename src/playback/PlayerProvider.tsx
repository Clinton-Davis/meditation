// The one audio player for the whole app. Timer, sessions and the playback tests all start
// queues through this, so only one thing ever plays and the player screen works for all of them.
import { useAudioPlaylist, useAudioPlaylistStatus } from 'expo-audio';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { finishLog, startLog, updateLogProgress } from '@/db/sessionLog';

import { queueAssets } from './assets';
import { setAppAudioMode } from './audioMode';
import { quietOff, quietOn } from './quietMode';
import { logEvent } from './diagnostics';
import {
  buildQueue,
  nextItemTrackIndex,
  offsetOfTrack,
  spanForTrack,
  type Queue,
  type QueueInputItem,
  type QueueItemSpan,
} from './queue';
import { toAudioSource } from './resolveSource';

export type ActiveSession = {
  name: string;
  sessionId: string | null;
  queue: Queue;
  /** Null for previews, which aren't logged. */
  logId: string | null;
  finished: boolean;
};

export type StartOptions = {
  sessionId?: string | null;
  /** False for library previews: not a meditation, so no session log row. Default true. */
  log?: boolean;
};

export type PlayerProgress = {
  item: QueueItemSpan;
  trackLabel: string;
  itemElapsedMs: number;
  totalElapsedMs: number;
};

type Player = {
  active: ActiveSession | null;
  playing: boolean;
  progress: PlayerProgress | null;
  /** Builds the queue and starts playing. Throws if the queue can't be built. */
  start: (name: string, items: QueueInputItem[], options?: StartOptions) => void;
  togglePause: () => void;
  skipItem: () => void;
  stop: () => void;
  /** Clears a finished session. */
  dismiss: () => void;
};

const PlayerContext = createContext<Player | null>(null);

export function usePlayer() {
  const player = use(PlayerContext);
  if (!player) throw new Error('usePlayer must be used inside PlayerProvider');
  return player;
}

export function fmtClock(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

const signed = (ms: number) => `${ms >= 0 ? '+' : ''}${(ms / 1000).toFixed(1)}s`;

export function PlayerProvider({ children }: { children: ReactNode }) {
  const playlist = useAudioPlaylist({ sources: [], updateInterval: 1000 });
  const status = useAudioPlaylistStatus(playlist);
  const [active, setActive] = useState<ActiveSession | null>(null);

  // Drift = real elapsed (minus pauses) vs planned offset, both measured from an anchor
  // that moves on skip. Only used for the diagnostics log.
  const clock = useRef({ anchorWall: 0, anchorOffset: 0, pausedMs: 0, pausedAt: 0 });
  const ended = useRef(false);
  const heardFirstSound = useRef(false);
  const userPaused = useRef(false);
  const wasPlaying = useRef(false);

  useEffect(() => {
    setAppAudioMode();
    const sub = AppState.addEventListener('change', (s) => logEvent(`app ${s}`));
    return () => sub.remove();
  }, []);

  const drift = useCallback((q: Queue, trackIndex: number) => {
    const c = clock.current;
    const now = Date.now();
    const paused = c.pausedMs + (c.pausedAt ? now - c.pausedAt : 0);
    return now - c.anchorWall - paused - (offsetOfTrack(q, trackIndex) - c.anchorOffset);
  }, []);

  // Native playlist events. These keep firing with the screen locked (Phase 0), so the end of
  // the session is handled here rather than in a screen.
  const queue = active?.queue;
  const logId = active?.logId ?? null;
  useEffect(() => {
    if (!queue) return;
    const last = queue.tracks.length - 1;

    const trackSub = playlist.addListener('trackChanged', ({ currentIndex }) => {
      const track = queue.tracks[currentIndex];
      if (!track || ended.current) return;
      if (logId) updateLogProgress(logId, offsetOfTrack(queue, currentIndex));
      logEvent(`track ${currentIndex + 1}/${queue.tracks.length} ${track.label}  drift ${signed(drift(queue, currentIndex))}`);
    });

    const statusSub = playlist.addListener('playlistStatusUpdate', (s) => {
      if (ended.current) return;
      if (s.playing && !heardFirstSound.current) {
        // Time from the first sound, not the tap: start-up delay isn't drift.
        heardFirstSound.current = true;
        const startup = Date.now() - clock.current.anchorWall;
        clock.current.anchorWall = Date.now();
        logEvent(`first sound after ${(startup / 1000).toFixed(1)}s`);
      }
      const atEnd =
        s.currentIndex === last &&
        (s.didJustFinish || (!s.playing && s.duration > 0 && s.currentTime >= s.duration - 0.3));
      if (atEnd) {
        ended.current = true;
        // The last track has finished, so its whole length is already in the real elapsed time.
        const d = drift(queue, last) - queue.tracks[last].durationMs;
        logEvent(`END  planned ${fmtClock(queue.totalMs)}  drift ${signed(d)}`);
        if (logId) finishLog(logId, queue.totalMs, true);
        quietOff();
        playlist.setActiveForLockScreen(false);
        setActive((a) => (a && a.queue === queue ? { ...a, finished: true } : a));
        return;
      }
      if (wasPlaying.current && !s.playing && !userPaused.current) {
        logEvent('paused outside the app (lock screen, notification or call)');
        clock.current.pausedAt = Date.now();
      }
      if (!wasPlaying.current && s.playing && clock.current.pausedAt) {
        clock.current.pausedMs += Date.now() - clock.current.pausedAt;
        clock.current.pausedAt = 0;
        logEvent('playing');
      }
      wasPlaying.current = s.playing;
    });

    return () => {
      trackSub.remove();
      statusSub.remove();
    };
  }, [playlist, queue, logId, drift]);

  const positionMs = useCallback(
    (a: ActiveSession) => (a.finished ? a.queue.totalMs : offsetOfTrack(a.queue, status.currentIndex) + status.currentTime * 1000),
    [status.currentIndex, status.currentTime],
  );

  const stop = useCallback(() => {
    if (!active) return;
    userPaused.current = true;
    ended.current = true;
    playlist.pause();
    playlist.setActiveForLockScreen(false);
    quietOff();
    if (!active.finished) {
      if (active.logId) finishLog(active.logId, positionMs(active), false);
      logEvent('STOP');
    }
    setActive(null);
  }, [active, playlist, positionMs]);

  const start = useCallback(
    (name: string, items: QueueInputItem[], { sessionId = null, log = true }: StartOptions = {}) => {
      const q = buildQueue(items, queueAssets);
      if (active && !active.finished && active.logId) finishLog(active.logId, positionMs(active), false);
      playlist.pause();
      playlist.clear();
      q.tracks.forEach((t) => playlist.add(toAudioSource(t.source)));
      playlist.setActiveForLockScreen(
        true,
        { title: name, artist: 'Stillora' },
        // Next/previous would move one queue track, not one session item.
        { showNextTrack: false, showPreviousTrack: false },
      );
      clock.current = { anchorWall: Date.now(), anchorOffset: 0, pausedMs: 0, pausedAt: 0 };
      ended.current = false;
      heardFirstSound.current = false;
      userPaused.current = false;
      wasPlaying.current = false;
      const id = log ? startLog(sessionId, name, q.totalMs) : null;
      // Previews aren't meditations: no Do Not Disturb for them.
      if (log) quietOn();
      else quietOff();
      setActive({ name, sessionId, queue: q, logId: id, finished: false });
      playlist.play();
      logEvent(`START ${name}  ${q.tracks.length} tracks  planned ${fmtClock(q.totalMs)}`);
    },
    [active, playlist, positionMs],
  );

  const togglePause = useCallback(() => {
    if (!active || active.finished) return;
    if (status.playing) {
      userPaused.current = true;
      clock.current.pausedAt = Date.now();
      playlist.pause();
      logEvent('paused (button)');
    } else {
      userPaused.current = false;
      playlist.play();
    }
  }, [active, playlist, status.playing]);

  const skipItem = useCallback(() => {
    if (!active || active.finished) return;
    const q = active.queue;
    const target = nextItemTrackIndex(q, status.currentIndex);
    if (target === null) {
      // Skipping the last item ends the session early.
      stop();
      return;
    }
    clock.current = { anchorWall: Date.now(), anchorOffset: offsetOfTrack(q, target), pausedMs: 0, pausedAt: 0 };
    logEvent(`skip to item ${spanForTrack(q, target)!.itemIndex + 1} (track ${target + 1})`);
    playlist.skipTo(target);
    if (!status.playing) {
      userPaused.current = false;
      playlist.play();
    }
  }, [active, playlist, status.currentIndex, status.playing, stop]);

  const dismiss = useCallback(() => {
    if (active?.finished) setActive(null);
  }, [active]);

  const progress = useMemo<PlayerProgress | null>(() => {
    if (!active) return null;
    const q = active.queue;
    const index = active.finished ? q.tracks.length - 1 : status.currentIndex;
    const span = spanForTrack(q, index);
    if (!span) return null;
    const pos = positionMs(active);
    return {
      item: span,
      trackLabel: q.tracks[index].label,
      itemElapsedMs: pos - offsetOfTrack(q, span.firstTrackIndex),
      totalElapsedMs: pos,
    };
  }, [active, status.currentIndex, positionMs]);

  const value = useMemo<Player>(
    () => ({
      active,
      playing: !!active && !active.finished && status.playing,
      progress,
      start,
      togglePause,
      skipItem,
      stop,
      dismiss,
    }),
    [active, status.playing, progress, start, togglePause, skipItem, stop, dismiss],
  );

  return <PlayerContext value={value}>{children}</PlayerContext>;
}
