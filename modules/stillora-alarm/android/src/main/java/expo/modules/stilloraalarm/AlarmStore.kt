package expo.modules.stilloraalarm

import android.content.Context
import org.json.JSONArray

/** One enabled alarm, as sent from JS. `days`: bit 0 = Monday … bit 6 = Sunday. */
data class AlarmSpec(
  val id: String,
  val hour: Int,
  val minute: Int,
  val days: Int,
  val url: String,
  val title: String,
)

/** Alarms live in SharedPreferences so they can be rescheduled after a reboot without JS running. */
object AlarmStore {
  private const val PREFS = "stillora_alarms"
  private const val KEY_ALARMS = "alarms"
  private const val KEY_CODES = "scheduled_codes"

  private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun save(ctx: Context, json: String) {
    prefs(ctx).edit().putString(KEY_ALARMS, json).apply()
  }

  fun load(ctx: Context): List<AlarmSpec> {
    val raw = prefs(ctx).getString(KEY_ALARMS, null) ?: return emptyList()
    return try {
      val arr = JSONArray(raw)
      (0 until arr.length()).map { i ->
        val o = arr.getJSONObject(i)
        AlarmSpec(
          id = o.getString("id"),
          hour = o.getInt("hour"),
          minute = o.getInt("minute"),
          days = o.getInt("days"),
          url = o.getString("url"),
          title = o.optString("title", "Stillora"),
        )
      }
    } catch (e: Exception) {
      emptyList()
    }
  }

  fun scheduledCodes(ctx: Context): Set<Int> =
    prefs(ctx).getStringSet(KEY_CODES, emptySet())!!.mapNotNull { it.toIntOrNull() }.toSet()

  fun saveScheduledCodes(ctx: Context, codes: Set<Int>) {
    prefs(ctx).edit().putStringSet(KEY_CODES, codes.map { it.toString() }.toSet()).apply()
  }
}
