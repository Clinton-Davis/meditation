# Stillora

Personal Android meditation app (Expo project `stillora`). Spec: [`../meditation_app_prd.md`](../meditation_app_prd.md).

**Current state: Phases 1–6 in daily use; Phase 7 (polish) in progress: icons, splash and animated intro done.** Playback tests and the diagnostics log are linked from the bottom of the Sessions tab.

## Layout

| Path | What |
|------|------|
| `src/playback/queue.ts` | Turns session items into one flat audio queue plus an item map (skip, progress, drift). Pure TS, unit-tested. |
| `src/playback/timer.ts` | Timer settings: limits, title, bell count. Unit-tested over every combination. |
| `src/playback/PlayerProvider.tsx` | The single app-wide player: start/pause/skip/stop, end-of-session handling, session log, diagnostics. `usePlayer()`. |
| `src/playback/diagnostics.ts` | On-disk event log (track changes with drift, END, interruptions), shown on the tests screen. |
| `src/playback/assets.ts` | Bundled bell and silence files. |
| `src/db/` | SQLite: migrations (full v1 data model), settings, session log, library, sessions. Writes call `notify()`; screens read with `useDb()` and refresh after any write. |
| `src/components/TimerForm.tsx` | Length and bell settings, shared by the Timer tab and session timers. |
| `src/app/` | Expo Router screens: `(tabs)/` (Sessions, Timer, Library), `session/[id]/` (editor, add audio, timer), `player`, `tests`. |
| `src/theme.ts` | Warm theme: colours, fonts, type scale, spacing. Style through these, not literals. |
| `src/components/` | Shared UI: `Screen`, `Button`/`IconButton`, `ProgressRing`/`ProgressBar`/`ItemSteps`, icons. |
| `modules/stillora-alarm/` | Local native modules (Kotlin). `StilloraAudio`: trims recordings without re-encoding. `StilloraQuiet`: Do Not Disturb rule for quiet mode. `StilloraAlarm`: exact alarm scheduling, reboot handling, ringing foreground service with the escalating bell (`AlarmBells.kt`), show-over-lock-screen. JS API in `index.ts`. |
| `src/recorder/trim.ts` | Finds where to cut silence from a recording's loudness samples (unit-tested). Screen: `src/app/record.tsx`. |
| `src/playback/quietMode.ts` | Quiet mode setting; DND on at session start, off at end/stop and on launch after a killed session. |
| `src/playback/audioMode.ts` | The one place the audio mode is set. Always set it in full: on Android a partial call turns background playback off. |
| `src/alarms/` | Alarm repeat days and next ring time (unit-tested; same rule as `AlarmScheduler.kt`), ringing redirect. |
| `scripts/generate-icons.cjs` | Builds the app icon, adaptive/monochrome layers, splash image and header logo from `design/Lotus_logo.jpg`. `npm run gen:icons` |
| `src/components/Intro.tsx` | Animated logo on launch (`assets/video/intro.mp4`), skipped when an alarm is ringing. |
| `scripts/generate-audio.mjs` | Synthesizes `assets/audio/*.mp3` (bell, silence, sample track) and the alarm's `stillora_alarm_bell.mp3`. `npm run gen:audio` |

## Commands

```bash
npm test             # queue, timer, alarm schedule and trim tests
npm run typecheck
npx expo lint
```

## Getting it on your phone

The app uses native modules (background audio), so it needs a **development build**; Expo Go won't work.

1. One-time: `npx eas-cli@latest login`, then `npx eas-cli@latest init` (links the project to your Expo account).
2. Build: `npx eas-cli@latest build --profile development --platform android`
3. Open the link EAS prints on your phone and install the APK (allow "install unknown apps" for your browser).
   The development profile installs as a separate app, **Stillora Dev** (`com.clintondavis.stillora.dev`, set in `app.config.js`), so it sits alongside the standalone Stillora.
4. Start the dev server: `npm run dev` (tunnel, needed on WSL), then open Stillora Dev and connect. Code changes then appear on the phone live.

For the real 20-minute locked-screen test, build a standalone APK instead (`--profile preview`), so the dev server and Wi-Fi aren't involved.

## Phase 0 test

Run **Full test** (~23 min: sample track, 2 min timer, 20 min timer with 5 min bells), lock the phone, and check off the list in the PRD (section 5). The event log on screen is saved to disk, so after unlocking it shows:
- `track …  drift …s`: track changes with timing drift. If these appear with correct times for the locked period, JS runs in the background.
- `END … drift …s`: the end-of-queue callback fired. Target: within ±2 s.
- `paused by system`: interruptions such as calls.
- `app background` / `app active`: app state changes.
