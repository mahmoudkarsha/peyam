package com.messenger.messenger_mobile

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
import android.util.Log

/**
 * Foreground service for a running call. Android 14+ requires a typed foreground service to
 * keep the microphone/camera in the background and to capture the screen (MediaProjection):
 * phoneCall|microphone (+camera for video calls, +mediaProjection while sharing).
 * Started and updated from Dart over the `messenger/call_service` channel (MainActivity).
 */
class CallService : Service() {
    companion object {
        private const val TAG = "CallService"
        private const val CHANNEL_ID = "messenger_ongoing_call"
        private const val NOTIFICATION_ID = 4711
        const val EXTRA_TITLE = "title"
        const val EXTRA_TEXT = "text"
        const val EXTRA_VIDEO = "video"
        const val EXTRA_SCREEN = "screen"

        @Volatile
        var instance: CallService? = null
            private set

        /** Starts the service, or updates the running one in place. Returns true if it was already running. */
        fun startOrUpdate(context: Context, title: String, text: String, video: Boolean, screen: Boolean): Boolean {
            val running = instance
            if (running != null) {
                running.apply(title, text, video, screen)
                return true
            }
            val intent = Intent(context, CallService::class.java)
                .putExtra(EXTRA_TITLE, title)
                .putExtra(EXTRA_TEXT, text)
                .putExtra(EXTRA_VIDEO, video)
                .putExtra(EXTRA_SCREEN, screen)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent) else context.startService(intent)
            return false
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, CallService::class.java))
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        instance = this
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        apply(
            intent?.getStringExtra(EXTRA_TITLE) ?: "Messenger",
            intent?.getStringExtra(EXTRA_TEXT) ?: "",
            intent?.getBooleanExtra(EXTRA_VIDEO, false) ?: false,
            intent?.getBooleanExtra(EXTRA_SCREEN, false) ?: false,
        )
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        instance = null
        super.onDestroy()
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        // The app was swiped away: the call is gone with it.
        stopSelf()
        super.onTaskRemoved(rootIntent)
    }

    fun apply(title: String, text: String, video: Boolean, screen: Boolean) {
        val notification = buildNotification(title, text)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notification)
            return
        }
        var types = ServiceInfo.FOREGROUND_SERVICE_TYPE_PHONE_CALL
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            if (video) types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
        }
        if (screen) types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
        // Fall back to fewer types if the OS refuses one (e.g. camera permission missing).
        val attempts = listOf(
            types,
            types and ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA.inv(),
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE or (if (screen) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION else 0) else types,
        ).distinct()
        for (t in attempts) {
            try {
                startForeground(NOTIFICATION_ID, notification, t)
                return
            } catch (e: Exception) {
                Log.w(TAG, "startForeground(types=$t) failed: ${e.message}")
            }
        }
    }

    private fun buildNotification(title: String, text: String): Notification {
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager.getNotificationChannel(CHANNEL_ID) == null) {
            val channel = NotificationChannel(CHANNEL_ID, title, NotificationManager.IMPORTANCE_LOW)
            channel.setShowBadge(false)
            manager.createNotificationChannel(channel)
        }
        val launch = packageManager.getLaunchIntentForPackage(packageName)?.apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
        }
        val pending = launch?.let {
            PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        }
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, CHANNEL_ID) else @Suppress("DEPRECATION") Notification.Builder(this)
        builder
            .setContentTitle(title)
            .setContentText(text)
            .setSmallIcon(applicationInfo.icon)
            .setOngoing(true)
            .setCategory(Notification.CATEGORY_CALL)
        if (pending != null) builder.setContentIntent(pending)
        return builder.build()
    }
}
