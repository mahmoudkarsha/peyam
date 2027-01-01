package de.newstarters.talk

import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import android.os.PowerManager
import android.view.WindowManager
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel

/**
 * What a call needs of the phone: the service, the screen that stays on, the
 * sensor at the ear, and the channel of message notifications.
 */
class CallChannel(private val activity: Activity) : MethodChannel.MethodCallHandler {
    private var nearEar: PowerManager.WakeLock? = null

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        try {
            when (call.method) {
                "inCall" -> inCall(call)
                "callOver" -> callOver()
                "messagesChannel" -> messagesChannel(call.argument<String>("channel") ?: "")
                else -> return result.notImplemented()
            }
            result.success(null)
        } catch (e: Exception) {
            result.error("CALL", e.javaClass.simpleName, null)
        }
    }

    private fun inCall(call: MethodCall) {
        CallService.show(
            activity.applicationContext,
            CallService.Shown(
                call.argument<String>("channel") ?: "",
                call.argument<String>("title") ?: "",
                call.argument<String>("text") ?: "",
                call.argument<Boolean>("video") ?: false,
                call.argument<Boolean>("screen") ?: false,
            ),
        )
        activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        atEar(call.argument<Boolean>("atEar") ?: false)
    }

    private fun atEar(on: Boolean) {
        val power = activity.getSystemService(Context.POWER_SERVICE) as PowerManager
        if (!on) {
            nearEar?.takeIf { it.isHeld }?.release()
            nearEar = null
            return
        }
        if (nearEar != null || !power.isWakeLockLevelSupported(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK)) return
        nearEar = power.newWakeLock(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK, "app:call").apply {
            // Released at the end of the call; the limit is only a net.
            acquire(4 * 60 * 60 * 1000L)
        }
    }

    fun callOver() {
        atEar(false)
        activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        CallService.stop(activity.applicationContext)
    }

    private fun messagesChannel(name: String) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = activity.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.createNotificationChannel(
            NotificationChannel("messages", name, NotificationManager.IMPORTANCE_HIGH),
        )
    }
}
