package expo.modules.stilloraalarm

import android.app.AutomaticZenRule
import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.service.notification.Condition
import android.service.notification.ZenPolicy
import android.util.Log
import androidx.annotation.RequiresApi
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Quiet mode (PRD Q1): Do Not Disturb while a session plays. */
class StilloraQuietModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("StilloraQuiet")

    Function("hasAccess") { QuietMode.hasAccess(context) }

    Function("openAccessSettings") {
      val intent = Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(intent)
      } catch (e: ActivityNotFoundException) {
        context.startActivity(
          Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
      }
    }

    /** Turns the app's Do Not Disturb rule on or off. False if there's no access or it failed. */
    Function("setQuiet") { on: Boolean -> QuietMode.set(context, on) }
  }
}

/**
 * Uses an app-owned automatic rule rather than the phone's main Do Not Disturb switch, so the
 * user's own DND settings are never changed, and the rule's policy lets media (the session) and
 * alarms through, plus repeat callers in case of an emergency.
 */
object QuietMode {
  private const val TAG = "StilloraQuiet"
  private const val PREFS = "stillora_quiet"
  private const val KEY_RULE = "rule_id"
  private val CONDITION: Uri = Uri.parse("condition://com.clintondavis.stillora/session")

  private fun nm(ctx: Context) = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  fun hasAccess(ctx: Context) = nm(ctx).isNotificationPolicyAccessGranted

  fun set(ctx: Context, on: Boolean): Boolean {
    val nm = nm(ctx)
    if (!nm.isNotificationPolicyAccessGranted) return false
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val id = ruleId(ctx, nm)
        val state = if (on) Condition.STATE_TRUE else Condition.STATE_FALSE
        nm.setAutomaticZenRuleState(id, Condition(CONDITION, "Meditating", state))
      } else {
        nm.setInterruptionFilter(
          if (on) NotificationManager.INTERRUPTION_FILTER_PRIORITY else NotificationManager.INTERRUPTION_FILTER_ALL,
        )
      }
      true
    } catch (e: Exception) {
      Log.w(TAG, "Could not change Do Not Disturb", e)
      false
    }
  }

  @RequiresApi(Build.VERSION_CODES.Q)
  private fun ruleId(ctx: Context, nm: NotificationManager): String {
    val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val rule = buildRule(ctx)
    val saved = prefs.getString(KEY_RULE, null)
    if (saved != null && nm.getAutomaticZenRule(saved) != null) {
      nm.updateAutomaticZenRule(saved, rule)
      return saved
    }
    val id = nm.addAutomaticZenRule(rule)
    prefs.edit().putString(KEY_RULE, id).apply()
    return id
  }

  @RequiresApi(Build.VERSION_CODES.Q)
  private fun buildRule(ctx: Context): AutomaticZenRule {
    val policy = ZenPolicy.Builder()
      .disallowAllSounds()
      .allowMedia(true)
      .allowAlarms(true)
      .allowRepeatCallers(true)
      .build()
    val settingsActivity = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.component
    return AutomaticZenRule(
      "Stillora session",
      null,
      settingsActivity,
      CONDITION,
      policy,
      NotificationManager.INTERRUPTION_FILTER_PRIORITY,
      true,
    )
  }
}
