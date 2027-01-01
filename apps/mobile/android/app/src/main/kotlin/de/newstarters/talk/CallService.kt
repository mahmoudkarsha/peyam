package de.newstarters.talk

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

/**
 * Keeps a running call alive in the background. Android 14 wants a typed
 * foreground service for the microphone, the camera and a captured screen.
 */
class CallService : Service() {
    companion object {
        private const val CHANNEL_ID = "ongoing_call"
        private const val NOTIFICATION_ID = 4711

        @Volatile
        private var running: CallService? = null

        /** Starts the service, or changes the running one. */
        fun show(context: Context, values: Shown) {
            val service = running
            if (service != null) {
                service.apply(values)
                return
            }
            val intent = Intent(context, CallService::class.java).putExtras(values.toExtras())
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, CallService::class.java))
        }
    }

    /** What the notification says and what the service is for. */
    data class Shown(
        val channel: String,
        val title: String,
        val text: String,
        val video: Boolean,
        val screen: Boolean,
    ) {
        fun toExtras(): android.os.Bundle = android.os.Bundle().also {
            it.putString("channel", channel)
            it.putString("title", title)
            it.putString("text", text)
            it.putBoolean("video", video)
            it.putBoolean("screen", screen)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        running = this
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val extras = intent?.extras
        apply(
            Shown(
                extras?.getString("channel") ?: "",
                extras?.getString("title") ?: "",
                extras?.getString("text") ?: "",
                extras?.getBoolean("video") ?: false,
                extras?.getBoolean("screen") ?: false,
            ),
        )
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        running = null
        super.onDestroy()
    }

    // The app was swiped away: the call is gone with it.
    override fun onTaskRemoved(rootIntent: Intent?) {
        stopSelf()
        super.onTaskRemoved(rootIntent)
    }

    private fun apply(values: Shown) {
        val notification = notification(values)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notification)
            return
        }
        val call = ServiceInfo.FOREGROUND_SERVICE_TYPE_PHONE_CALL
        var microphone = 0
        var camera = 0
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            microphone = ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            if (values.video) camera = ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
        }
        val screen = if (values.screen) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION else 0
        // Android refuses a type whose permission is missing: then with fewer.
        for (types in listOf(call or microphone or camera or screen, call or microphone or screen, call).distinct()) {
            try {
                startForeground(NOTIFICATION_ID, notification, types)
                return
            } catch (_: Exception) {
                // The next, smaller set.
            }
        }
        stopSelf()
    }

    private fun notification(values: Shown): Notification {
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                NotificationChannel(CHANNEL_ID, values.channel, NotificationManager.IMPORTANCE_LOW)
                    .apply { setShowBadge(false) },
            )
            Notification.Builder(this, CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }
        packageManager.getLaunchIntentForPackage(packageName)?.let {
            it.flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
            builder.setContentIntent(
                PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE),
            )
        }
        return builder
            .setContentTitle(values.title)
            .setContentText(values.text)
            .setSmallIcon(applicationInfo.icon)
            .setOngoing(true)
            .setCategory(Notification.CATEGORY_CALL)
            .build()
    }
}
