package expo.modules.stilloraalarm

import android.Manifest
import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class StilloraAlarmModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("StilloraAlarm")

    /** Replaces all alarms. JSON array of {id, hour, minute, days, url, title}; only enabled ones. */
    Function("setAlarms") { json: String ->
      AlarmStore.save(context, json)
      AlarmScheduler.rescheduleAll(context)
    }

    /** One-off ring after `seconds`, for trying the alarm out. */
    Function("ringIn") { seconds: Int, id: String, url: String, title: String ->
      AlarmScheduler.schedule(context, id, url, title, System.currentTimeMillis() + seconds * 1000L, codeKey = "stillora-test")
    }

    Function("stopRinging") {
      AlarmService.stop(context)
    }

    Function("getRingingId") {
      AlarmService.ringingId
    }

    Function("getPermissions") {
      val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      mapOf(
        "notifications" to NotificationManagerCompat.from(context).areNotificationsEnabled(),
        "exactAlarms" to AlarmScheduler.canScheduleExact(context),
        "fullScreen" to (Build.VERSION.SDK_INT < 34 || nm.canUseFullScreenIntent()),
      )
    }

    AsyncFunction("requestNotificationPermission") { promise: Promise ->
      Permissions.askForPermissionsWithPermissionsManager(appContext.permissions, promise, Manifest.permission.POST_NOTIFICATIONS)
    }

    /** Opens the system settings page for one permission: notifications, exactAlarms or fullScreen. */
    Function("openSettings") { kind: String ->
      val pkg = context.packageName
      val intent = when {
        kind == "exactAlarms" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ->
          Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:$pkg"))
        kind == "fullScreen" && Build.VERSION.SDK_INT >= 34 ->
          Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:$pkg"))
        kind == "notifications" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O ->
          Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg)
        else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$pkg"))
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(intent)
      } catch (e: ActivityNotFoundException) {
        context.startActivity(
          Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$pkg")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
      }
    }

    /** Alarm screen: show over the lock screen while it's needed, then stop. */
    Function("setShowOverLockScreen") { on: Boolean ->
      val activity = appContext.currentActivity ?: return@Function
      activity.runOnUiThread { LockScreen.apply(activity, on) }
    }
  }
}
