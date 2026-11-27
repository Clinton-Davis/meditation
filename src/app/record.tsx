// Recorder (PRD L2): write or paste a script, read it aloud while recording, listen back, then
// save (silence trimmed to ~2 s either side), record again, or discard. With ?id= it re-records
// an existing recording; every session using it then plays the new take.
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  type RecordingOptions,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, IconButton } from '@/components/Button';
import { BackIcon, MicIcon, PauseIcon, PlayIcon, StopIcon } from '@/components/Icons';
import { Screen } from '@/components/Screen';
import { getAudio, saveRecording, updateRecordingText } from '@/db/library';
import { setAppAudioMode } from '@/playback/audioMode';
import { fmtClock, usePlayer } from '@/playback/PlayerProvider';
import { findTrim, type Level, type Trim } from '@/recorder/trim';
import { colors, fonts, glow, radius, space, touch, type } from '@/theme';

// Mono AAC voice. Metering gives the loudness samples used to find the silence to trim.
const VOICE: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 96_000,
  isMeteringEnabled: true,
};
const SAMPLE_MS = 100;
const KEEP_AWAKE = 'stillora-recorder';

type Phase = 'prepare' | 'recording' | 'review' | 'saving';
type Take = { uri: string; durationMs: number; trim: Trim | null };

function deleteFile(uri: string | null | undefined) {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // Temporary file; nothing to do if it's already gone.
  }
}

export default function RecordScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [existing] = useState(() => (id ? getAudio(id) : null));
  const player = usePlayer();
  const recorder = useAudioRecorder(VOICE);

  const [phase, setPhase] = useState<Phase>('prepare');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [script, setScript] = useState(existing?.script ?? '');
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(-160);
  const [take, setTake] = useState<Take | null>(null);

  const levels = useRef<Level[]>([]);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);
  const takeRef = useRef<Take | null>(null);
  const saved = useRef(false);

  useEffect(() => {
    takeRef.current = take;
  }, [take]);

  // Leaving the screen: stop recording and remove any unsaved take.
  useEffect(
    () => () => {
      if (poll.current) clearInterval(poll.current);
      if (recorder.isRecording) recorder.stop().catch(() => {});
      deactivateKeepAwake(KEEP_AWAKE);
      setAppAudioMode().catch(() => {});
      if (!saved.current) deleteFile(takeRef.current?.uri);
    },
    [recorder],
  );

  // While recording, Back does nothing: press Stop first.
  useEffect(() => {
    if (phase !== 'recording') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [phase]);

  const beginRecording = async () => {
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Microphone needed',
        'Stillora needs the microphone to record your voice.',
        perm.canAskAgain
          ? [{ text: 'OK' }]
          : [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open settings', onPress: () => Linking.openSettings() },
            ],
      );
      return;
    }
    try {
      await setAppAudioMode({ recording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (e) {
      Alert.alert('Could not start recording', e instanceof Error ? e.message : String(e));
      return;
    }
    levels.current = [];
    setElapsed(0);
    setPhase('recording');
    activateKeepAwakeAsync(KEEP_AWAKE).catch(() => {});
    poll.current = setInterval(() => {
      const s = recorder.getStatus();
      if (!s.isRecording) return;
      const db = s.metering ?? -160;
      levels.current.push({ t: s.durationMillis, db });
      setElapsed(s.durationMillis);
      setLevel(db);
    }, SAMPLE_MS);
  };

  const record = () => {
    if (player.active && !player.active.finished) {
      Alert.alert('Stop what is playing?', `"${player.active.name}" is playing. It has to stop while you record.`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Stop and record',
          onPress: () => {
            player.stop();
            beginRecording();
          },
        },
      ]);
    } else {
      beginRecording();
    }
  };

  const stopRecording = async () => {
    if (poll.current) clearInterval(poll.current);
    poll.current = null;
    const durationMs = recorder.getStatus().durationMillis;
    try {
      await recorder.stop();
    } finally {
      deactivateKeepAwake(KEEP_AWAKE);
      setAppAudioMode().catch(() => {});
    }
    const uri = recorder.uri;
    if (!uri) {
      Alert.alert('Nothing was recorded');
      setPhase('prepare');
      return;
    }
    setTake({ uri, durationMs, trim: findTrim(levels.current, durationMs) });
    setPhase('review');
  };

  const recordAgain = () => {
    deleteFile(take?.uri);
    setTake(null);
    setPhase('prepare');
  };

  const discard = () => {
    deleteFile(take?.uri);
    setTake(null);
    router.back();
  };

  const save = async () => {
    if (!take) return;
    setPhase('saving');
    const name = title.trim() || `Recording ${new Date().toLocaleDateString([], { day: 'numeric', month: 'short' })}`;
    const playing = player.active?.queue.tracks ?? [];
    try {
      await saveRecording({
        id: existing?.id,
        title: name,
        script,
        tempUri: take.uri,
        trim: take.trim,
        isInUse: (uri) => playing.some((t) => t.source === uri),
      });
      saved.current = true;
      router.back();
    } catch (e) {
      setPhase('review');
      Alert.alert('Could not save', e instanceof Error ? e.message : String(e));
    }
  };

  const textChanged = !!existing && (title.trim() !== existing.title || script !== (existing.script ?? ''));

  return (
    <Screen>
      <View style={styles.top}>
        {phase === 'recording' ? (
          <View style={{ height: 28 }} />
        ) : (
          <Pressable onPress={() => router.back()} hitSlop={16} accessibilityRole="button" accessibilityLabel="Back">
            <BackIcon size={28} />
          </Pressable>
        )}
        <Text style={type.eyebrow}>{existing ? 'Record again' : 'Record'}</Text>
        <View style={{ width: 28 }} />
      </View>

      {phase === 'prepare' && (
        <>
          <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Title, e.g. Morning affirmations"
              placeholderTextColor={colors.muted}
              style={styles.title}
              maxLength={80}
              cursorColor={colors.accent}
              selectionColor={colors.accent}
            />
            <TextInput
              value={script}
              onChangeText={setScript}
              placeholder="Type or paste what you'll read. It shows in large text while you record."
              placeholderTextColor={colors.muted}
              multiline
              textAlignVertical="top"
              style={styles.scriptInput}
              cursorColor={colors.accent}
              selectionColor={colors.accent}
            />
            {textChanged && (
              <Button
                label="Save text without recording"
                onPress={() => {
                  updateRecordingText(existing!.id, title.trim() || existing!.title, script);
                  router.back();
                }}
              />
            )}
          </ScrollView>
          <View style={styles.bottom}>
            <RecordButton onPress={record} />
            <Text style={type.meta}>Tap to start recording</Text>
          </View>
        </>
      )}

      {phase === 'recording' && (
        <>
          <View style={styles.status}>
            <View style={styles.dot} />
            <Text style={[type.label, styles.elapsed]}>{fmtClock(elapsed)}</Text>
            <LevelMeter db={level} />
          </View>
          <ScrollView style={styles.reading} contentContainerStyle={styles.readingContent}>
            <Text style={styles.readingText}>{script.trim() || 'Speak when you are ready.'}</Text>
          </ScrollView>
          <View style={styles.bottom}>
            <IconButton size="primary" label="Stop recording" icon={<StopIcon size={30} color={colors.onAccent} />} onPress={stopRecording} />
            <Text style={type.meta}>Tap to stop</Text>
          </View>
        </>
      )}

      {(phase === 'review' || phase === 'saving') && take && (
        <Review take={take} saving={phase === 'saving'} onSave={save} onAgain={recordAgain} onDiscard={discard} />
      )}
    </Screen>
  );
}

function RecordButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Start recording"
      onPress={onPress}
      style={({ pressed }) => [styles.recordButton, pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] }]}
    >
      <MicIcon size={34} color={colors.onAccent} />
    </Pressable>
  );
}

function LevelMeter({ db }: { db: number }) {
  const amount = Math.min(1, Math.max(0, (db + 60) / 60));
  return (
    <View style={styles.meter}>
      <View style={[styles.meterFill, { width: `${amount * 100}%` }]} />
    </View>
  );
}

/** Listen back to the part that will be kept, then save, record again, or discard. */
function Review({
  take,
  saving,
  onSave,
  onAgain,
  onDiscard,
}: {
  take: Take;
  saving: boolean;
  onSave: () => void;
  onAgain: () => void;
  onDiscard: () => void;
}) {
  const audio = useAudioPlayer({ uri: take.uri }, { updateInterval: 200 });
  const status = useAudioPlayerStatus(audio);
  const start = take.trim?.startMs ?? 0;
  const end = take.trim?.endMs ?? take.durationMs;
  const position = Math.max(0, status.currentTime * 1000 - start);

  // Stop at the end of the kept part.
  useEffect(() => {
    if (status.playing && status.currentTime * 1000 >= end) audio.pause();
  }, [audio, status.playing, status.currentTime, end]);

  const toggle = () => {
    if (status.playing) {
      audio.pause();
      return;
    }
    const at = status.currentTime * 1000;
    if (at < start || at >= end - 200) audio.seekTo(start / 1000);
    audio.play();
  };

  const trimmedStart = start / 1000;
  const trimmedEnd = (take.durationMs - end) / 1000;

  return (
    <>
      <View style={styles.reviewCenter}>
        <Text style={type.heading}>Listen back</Text>
        <Text style={type.clock}>{fmtClock(Math.min(position, end - start))}</Text>
        <Text style={type.meta}>of {fmtClock(end - start)}</Text>
        <IconButton
          size="primary"
          label={status.playing ? 'Pause' : 'Play'}
          icon={status.playing ? <PauseIcon size={30} /> : <PlayIcon size={30} />}
          onPress={toggle}
        />
        <Text style={[type.meta, styles.center]}>
          {take.trim
            ? `Silence trimmed: ${trimmedStart.toFixed(1)} s from the start, ${trimmedEnd.toFixed(1)} s from the end.`
            : 'Kept as recorded: no long silence to trim.'}
        </Text>
      </View>
      <View style={styles.actions}>
        {saving ? (
          <ActivityIndicator color={colors.accent} style={{ minHeight: 64 }} />
        ) : (
          <>
            <Button variant="primary" label="Save" onPress={onSave} style={{ minHeight: 64 }} />
            <View style={styles.row}>
              <Button label="Record again" onPress={onAgain} style={{ flex: 1 }} />
              <Button variant="danger" label="Discard" onPress={onDiscard} style={{ flex: 1 }} />
            </View>
          </>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space.md },
  page: { gap: space.md, paddingBottom: space.lg },
  title: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: colors.text,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: space.sm,
  },
  scriptInput: {
    fontFamily: fonts.body,
    fontSize: 18,
    lineHeight: 27,
    color: colors.text,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: space.lg,
    minHeight: 260,
  },
  bottom: { alignItems: 'center', gap: space.sm, paddingBottom: space.xl },
  recordButton: {
    width: touch.primary,
    height: touch.primary,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: glow.strong,
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.danger },
  elapsed: { fontVariant: ['tabular-nums'], minWidth: 48 },
  meter: { flex: 1, height: 6, borderRadius: radius.pill, backgroundColor: colors.track, overflow: 'hidden' },
  meterFill: { height: '100%', backgroundColor: colors.accent, borderRadius: radius.pill },
  reading: { flex: 1 },
  readingContent: { paddingVertical: space.lg },
  // Large and generous so it can be read aloud at arm's length, half awake.
  readingText: { fontFamily: fonts.body, fontSize: 26, lineHeight: 40, color: colors.text },
  reviewCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  center: { textAlign: 'center' },
  actions: { gap: space.md, paddingBottom: space.xl },
  row: { flexDirection: 'row', gap: space.md },
});
