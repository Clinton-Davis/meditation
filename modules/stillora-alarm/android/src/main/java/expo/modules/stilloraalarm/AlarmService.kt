package expo.modules.stilloraalarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

/**
 * Rings until stopped from the app. Runs as a foreground service so it keeps going with the
 * screen off; its full-screen notification opens the alarm screen over the lock screen.
 */
class AlarmService : Service() {
  companion object {
    private const val CHANNEL = "stillora_alarm"
    private const val NOTIFICATION_ID = 4711

    @Volatile
    var ringingId: String? = null
      private set

    fun start(ctx: Context, id: String, url: String, title: String) {
      val intent = Intent(ctx, AlarmService::class.java)
        .putExtra(AlarmScheduler.EXTRA_ID, id)
        .putExtra(AlarmScheduler.EXTRA_URL, url)
        .putExtra(AlarmScheduler.EXTRA_TITLE, title)
      ContextCompat.startForegroundService(ctx, intent)
    }

    fun stop(ctx: Context) {
      ctx.stopService(Intent(ctx, AlarmService::class.java))
    }
  }

  private var bells: AlarmBells? = null
  private var wakeLock: PowerManager.WakeLock? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val id = intent?.getStringExtra(AlarmScheduler.EXTRA_ID)
    val url = intent?.getStringExtra(AlarmScheduler.EXTRA_URL)
    val title = intent?.getStringExtra(AlarmScheduler.EXTRA_TITLE) ?: "Stillora"
    if (id == null || url == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    ringingId = id
    // If the app is already open in the background, let it show over the lock screen before the
    // full-screen notification brings it forward.
    LockScreen.showCurrentOverLock()
    ensureChannel()
    val notification = buildNotification(url, title)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
    if (wakeLock == null) {
      val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
      wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Stillora:alarm").apply {
        setReferenceCounted(false)
        acquire(3 * 60 * 60 * 1000L)
      }
    }
    if (bells == null) bells = AlarmBells(this).also { it.start() }
    // If the system kills the service, start it again with the same alarm: it rings until stopped.
    return START_REDELIVER_INTENT
  }

  override fun onDestroy() {
    bells?.release()
    bells = null
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
    ringingId = null
    super.onDestroy()
  }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (nm.getNotificationChannel(CHANNEL) != null) return
    val channel = NotificationChannel(CHANNEL, "Alarms", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "Morning alarm that opens your session"
      setSound(null, null) // the bells are played by AlarmBells
      enableVibration(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setBypassDnd(true)
    }
    nm.createNotificationChannel(channel)
  }

  private fun buildNotification(url: String, title: String): Notification {
    val open = PendingIntent.getActivity(
      this,
      0,
      AlarmScheduler.openAppIntent(this, url),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    return NotificationCompat.Builder(this, CHANNEL)
      .setSmallIcon(R.drawable.stillora_alarm_icon)
      .setContentTitle(title)
      .setContentText("Time to meditate. Tap to start your session.")
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setAutoCancel(false)
      .setContentIntent(open)
      .setFullScreenIntent(open, true)
      .addAction(0, "Start session", open)
      .build()
  }
}
