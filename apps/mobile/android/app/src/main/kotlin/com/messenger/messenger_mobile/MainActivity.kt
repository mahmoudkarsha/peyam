package com.messenger.messenger_mobile

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        // Voice-note waveform, duration and a seekable WAV copy (see AudioDecoder and lib/ui/voice/voice_cache.dart).
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "messenger/audio").setMethodCallHandler(AudioDecoder::handle)
        // Ongoing-call foreground service (see CallService and lib/core/call_platform.dart).
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "messenger/call_service").setMethodCallHandler { call, result ->
            when (call.method) {
                "start" -> {
                    try {
                        val wasRunning = CallService.startOrUpdate(
                            applicationContext,
                            call.argument<String>("title") ?: "Messenger",
                            call.argument<String>("text") ?: "",
                            call.argument<Boolean>("video") ?: false,
                            call.argument<Boolean>("screen") ?: false,
                        )
                        result.success(wasRunning)
                    } catch (e: Exception) {
                        result.error("CALL_SERVICE", e.message, null)
                    }
                }
                "stop" -> {
                    CallService.stop(applicationContext)
                    result.success(null)
                }
                else -> result.notImplemented()
            }
        }
    }
}
