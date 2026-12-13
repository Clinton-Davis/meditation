package expo.modules.stilloraalarm

import android.app.Activity
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import expo.modules.core.interfaces.ReactActivityLifecycleListener
import java.lang.ref.WeakReference

object LockScreen {
  /** The app's screen, if it exists. Kept so the alarm can put it over the lock screen even when it's in the background. */
  private var current: WeakReference<Activity>? = null

  fun track(activity: Activity) {
    current = WeakReference(activity)
  }

  fun forget(activity: Activity) {
    if (current?.get() === activity) current = null
  }

  /** Called when an alarm starts ringing: if the app is already running, show it over the lock screen now. */
  fun showCurrentOverLock() {
    val activity = current?.get() ?: return
    if (activity.isFinishing || activity.isDestroyed) return
    activity.runOnUiThread { apply(activity, true) }
  }

  /** Lets the app show over the lock screen and turn the screen on (alarm screen), or stop doing so. */
  @Suppress("DEPRECATION")
  fun apply(activity: Activity, on: Boolean) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      activity.setShowWhenLocked(on)
      activity.setTurnScreenOn(on)
    } else {
      val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
      if (on) activity.window.addFlags(flags) else activity.window.clearFlags(flags)
    }
  }
}

/**
 * While an alarm rings, the app opens straight over the lock screen, before any JS has run.
 * A fresh start is handled in onCreate. If the app was already running in the background, the alarm
 * only delivers a new intent and the screen is never resumed behind the lock screen, so the flags
 * are also set when the alarm starts (AlarmService) and on onNewIntent.
 */
class AlarmActivityListener : ReactActivityLifecycleListener {
  override fun onCreate(activity: Activity?, savedInstanceState: Bundle?) {
    if (activity == null) return
    LockScreen.track(activity)
    if (AlarmService.ringingId != null) LockScreen.apply(activity, true)
  }

  override fun onResume(activity: Activity?) {
    if (activity == null) return
    LockScreen.track(activity)
    if (AlarmService.ringingId != null) LockScreen.apply(activity, true)
  }

  override fun onNewIntent(intent: Intent?): Boolean {
    if (AlarmService.ringingId != null) LockScreen.showCurrentOverLock()
    return false
  }

  override fun onDestroy(activity: Activity?) {
    if (activity != null) LockScreen.forget(activity)
  }
}
