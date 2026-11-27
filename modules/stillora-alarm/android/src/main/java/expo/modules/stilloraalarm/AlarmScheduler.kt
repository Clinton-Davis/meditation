package expo.modules.stilloraalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.util.Log
import java.util.Calendar

object AlarmScheduler {
  const val ACTION_FIRE = "expo.modules.stilloraalarm.FIRE"
  const val EXTRA_ID = "id"
  const val EXTRA_URL = "url"
  const val EXTRA_TITLE = "title"
  private const val TAG = "StilloraAlarm"

  /** Next time at hour:minute on one of `days` (bit 0 = Monday), strictly after `nowMillis`. Same rule as src/alarms/schedule.ts. */
  fun nextTrigger(hour: Int, minute: Int, days: Int, nowMillis: Long): Long? {
    if ((days and 0x7F) == 0) return null
    val now = Calendar.getInstance().apply { timeInMillis = nowMillis }
    for (offset in 0..7) {
      val c = now.clone() as Calendar
      c.add(Calendar.DAY_OF_YEAR, offset)
      c.set(Calendar.HOUR_OF_DAY, hour)
      c.set(Calendar.MINUTE, minute)
      c.set(Calendar.SECOND, 0)
      c.set(Calendar.MILLISECOND, 0)
      if (c.timeInMillis <= nowMillis) continue
      // Calendar: SUNDAY = 1 … SATURDAY = 7. Monday-first index: MONDAY -> 0, SUNDAY -> 6.
      val weekday = (c.get(Calendar.DAY_OF_WEEK) + 5) % 7
      if ((days and (1 shl weekday)) != 0) return c.timeInMillis
    }
    return null
  }

  fun requestCode(id: String) = id.hashCode()

  private fun fireIntent(ctx: Context, id: String, url: String, title: String) =
    Intent(ctx, AlarmReceiver::class.java)
      .setAction(ACTION_FIRE)
      .putExtra(EXTRA_ID, id)
      .putExtra(EXTRA_URL, url)
      .putExtra(EXTRA_TITLE, title)

  fun openAppIntent(ctx: Context, url: String) =
    Intent(Intent.ACTION_VIEW, Uri.parse(url))
      .setPackage(ctx.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

  private const val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

  /** `codeKey` picks the alarm slot; a test ring uses its own so it doesn't replace the real alarm. */
  fun schedule(ctx: Context, id: String, url: String, title: String, triggerAt: Long, codeKey: String = id) {
    val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val code = requestCode(codeKey)
    val fire = PendingIntent.getBroadcast(ctx, code, fireIntent(ctx, id, url, title), FLAGS)
    val show = PendingIntent.getActivity(ctx, code, openAppIntent(ctx, url), FLAGS)
    try {
      // An alarm-clock alarm: exact, wakes the phone from Doze, shows in the status bar.
      am.setAlarmClock(AlarmManager.AlarmClockInfo(triggerAt, show), fire)
    } catch (e: SecurityException) {
      Log.w(TAG, "Exact alarms not allowed, falling back to inexact", e)
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, fire)
    }
  }

  private fun cancel(ctx: Context, code: Int) {
    val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val intent = Intent(ctx, AlarmReceiver::class.java).setAction(ACTION_FIRE)
    val pi = PendingIntent.getBroadcast(ctx, code, intent, PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)
    if (pi != null) {
      am.cancel(pi)
      pi.cancel()
    }
  }

  /** Cancels everything this module scheduled, then schedules the next ring of every saved alarm. */
  fun rescheduleAll(ctx: Context) {
    AlarmStore.scheduledCodes(ctx).forEach { cancel(ctx, it) }
    val now = System.currentTimeMillis() + 1000
    val codes = mutableSetOf<Int>()
    for (a in AlarmStore.load(ctx)) {
      val at = nextTrigger(a.hour, a.minute, a.days, now) ?: continue
      schedule(ctx, a.id, a.url, a.title, at)
      codes.add(requestCode(a.id))
    }
    AlarmStore.saveScheduledCodes(ctx, codes)
  }

  fun canScheduleExact(ctx: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
    val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    return am.canScheduleExactAlarms()
  }
}
