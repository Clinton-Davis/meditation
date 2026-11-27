package expo.modules.stilloraalarm

import android.app.Activity
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import expo.modules.core.interfaces.ReactActivityLifecycleListener

object LockScreen {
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

/** While an alarm rings, the app opens straight over the lock screen, before any JS has run. */
class AlarmActivityListener : ReactActivityLifecycleListener {
  override fun onCreate(activity: Activity?, savedInstanceState: Bundle?) {
    if (activity != null && AlarmService.ringingId != null) LockScreen.apply(activity, true)
  }

  override fun onResume(activity: Activity?) {
    if (activity != null && AlarmService.ringingId != null) LockScreen.apply(activity, true)
  }
}
