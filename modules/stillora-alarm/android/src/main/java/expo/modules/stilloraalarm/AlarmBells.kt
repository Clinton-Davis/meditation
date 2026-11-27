package expo.modules.stilloraalarm

import android.content.Context
import android.media.AudioAttributes
import android.media.SoundPool
import android.os.Handler
import android.os.Looper
import android.os.SystemClock

/**
 * The wake-up bell pattern. Times are seconds since the alarm started.
 * - 0–20 s: a very quiet bell every 10 s.
 * - From 20 s: each bell a little louder, reaching full volume at 60 s.
 * - From 30 s: bells come closer together.
 * - From 60 s: bell after bell at full volume, until stopped.
 * Volume is relative to the phone's alarm volume.
 */
object AlarmEscalation {
  private const val QUIET = 0.05
  private const val FASTEST_GAP = 1.5

  fun volume(t: Double): Double = when {
    t < 20 -> QUIET
    t < 60 -> {
      val x = (t - 20) / 40
      QUIET + (1.0 - QUIET) * x * x
    }
    else -> 1.0
  }

  fun gapSeconds(t: Double): Double = when {
    t < 30 -> 10.0
    t < 60 -> 10.0 - (10.0 - FASTEST_GAP) * ((t - 30) / 30)
    else -> FASTEST_GAP
  }
}

/** Plays the bell on the alarm stream (so it sounds in silent mode and Do Not Disturb) following AlarmEscalation. */
class AlarmBells(ctx: Context) {
  private val pool: SoundPool = SoundPool.Builder()
    .setMaxStreams(5)
    .setAudioAttributes(
      AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build(),
    )
    .build()
  private val handler = Handler(Looper.getMainLooper())
  private var soundId = 0
  private var loaded = false
  private var running = false
  private var startedAt = 0L
  private val tick = Runnable { ring() }

  init {
    pool.setOnLoadCompleteListener { _, id, status ->
      if (status == 0 && id == soundId) {
        loaded = true
        if (running) ring()
      }
    }
    soundId = pool.load(ctx, R.raw.stillora_alarm_bell, 1)
  }

  fun start() {
    if (running) return
    running = true
    startedAt = SystemClock.elapsedRealtime()
    if (loaded) ring()
  }

  private fun ring() {
    if (!running) return
    handler.removeCallbacks(tick)
    val t = (SystemClock.elapsedRealtime() - startedAt) / 1000.0
    val v = AlarmEscalation.volume(t).toFloat()
    pool.play(soundId, v, v, 1, 0, 1f)
    handler.postDelayed(tick, (AlarmEscalation.gapSeconds(t) * 1000).toLong())
  }

  fun release() {
    running = false
    handler.removeCallbacks(tick)
    pool.release()
  }
}
