package com.peyam.app

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        // The waveform, length and a seekable copy of a voice message.
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "app/audio")
            .setMethodCallHandler(AudioDecoder::handle)
    }
}
