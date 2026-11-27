package expo.modules.stilloraalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** An alarm went off: start ringing, and book the next occurrence. */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    if (intent.action != AlarmScheduler.ACTION_FIRE) return
    val id = intent.getStringExtra(AlarmScheduler.EXTRA_ID) ?: return
    val url = intent.getStringExtra(AlarmScheduler.EXTRA_URL) ?: return
    val title = intent.getStringExtra(AlarmScheduler.EXTRA_TITLE) ?: "Stillora"
    AlarmService.start(ctx, id, url, title)
    AlarmScheduler.rescheduleAll(ctx)
  }
}

/** Alarms are cleared on reboot, update and clock changes; put them back. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    AlarmScheduler.rescheduleAll(ctx)
  }
}
