package de.newstarters.talk

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private var calls: CallChannel? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        val messenger = flutterEngine.dartExecutor.binaryMessenger
        // The waveform, length and a seekable copy of a voice message.
        MethodChannel(messenger, "app/audio").setMethodCallHandler(AudioDecoder::handle)
        // The service, screen and sensor of a call.
        calls = CallChannel(this)
        MethodChannel(messenger, "app/call").setMethodCallHandler(calls)
    }

    override fun onDestroy() {
        // Without its screen there is no call.
        if (isFinishing) calls?.callOver()
        super.onDestroy()
    }
}
