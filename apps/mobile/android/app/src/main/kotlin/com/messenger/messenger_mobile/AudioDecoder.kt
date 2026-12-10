package com.messenger.messenger_mobile

import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.os.Handler
import android.os.Looper
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.Executors
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

/**
 * Decodes a voice note (AAC/M4A from the app, Opus/WebM or Ogg from browsers) into:
 * - `peaks`: [bars] levels in 0..1 for the waveform (RMS per 20 ms block, bucketed and normalised),
 * - `durationMs`: the real length, counted from decoded samples (browser WebM files carry none),
 * - a mono 16-bit WAV at [wavPath], which plays and seeks reliably (browser WebM has no seek index).
 * Channel `messenger/audio`, method `decode` {path, wavPath, bars}.
 */
object AudioDecoder {
    private val executor = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())

    fun handle(call: MethodCall, result: MethodChannel.Result) {
        if (call.method != "decode") return result.notImplemented()
        val path = call.argument<String>("path") ?: return result.error("ARGS", "path missing", null)
        val wavPath = call.argument<String>("wavPath")
        val bars = call.argument<Int>("bars") ?: 44
        executor.execute {
            try {
                val out = decode(path, wavPath, bars)
                main.post { result.success(out) }
            } catch (e: Throwable) {
                main.post { result.error("DECODE", e.message ?: e.javaClass.simpleName, null) }
            }
        }
    }

    private fun decode(path: String, wavPath: String?, bars: Int): Map<String, Any> {
        val extractor = MediaExtractor()
        extractor.setDataSource(path)
        var track = -1
        var format: MediaFormat? = null
        for (i in 0 until extractor.trackCount) {
            val f = extractor.getTrackFormat(i)
            if (f.getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true) {
                track = i
                format = f
                break
            }
        }
        if (track < 0 || format == null) {
            extractor.release()
            throw IllegalStateException("no audio track")
        }
        extractor.selectTrack(track)
        val codec = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
        codec.configure(format, null, null, 0)
        codec.start()

        var inRate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
        var channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
        // Voice needs no more than 16 kHz; decimating keeps the WAV small.
        var factor = max(1, inRate / 16000)
        var outRate = inRate / factor

        val wav = wavPath?.let { File("$it.part") }
        val sink = wav?.let { BufferedOutputStream(FileOutputStream(it), 1 shl 16) }
        sink?.write(ByteArray(44)) // header written at the end

        val blockRms = ArrayList<Float>(4096)
        var blockSize = max(1, outRate / 50)
        var blockSum = 0.0
        var blockCount = 0
        var outSamples = 0L
        var accum = 0.0
        var accumN = 0
        val sampleBuf = ByteBuffer.allocate(2).order(ByteOrder.LITTLE_ENDIAN)

        val info = MediaCodec.BufferInfo()
        var inputDone = false
        var outputDone = false
        try {
            while (!outputDone) {
                if (!inputDone) {
                    val inIndex = codec.dequeueInputBuffer(10_000)
                    if (inIndex >= 0) {
                        val buf = codec.getInputBuffer(inIndex)!!
                        val n = extractor.readSampleData(buf, 0)
                        if (n < 0) {
                            codec.queueInputBuffer(inIndex, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                            inputDone = true
                        } else {
                            codec.queueInputBuffer(inIndex, 0, n, extractor.sampleTime, 0)
                            extractor.advance()
                        }
                    }
                }
                val outIndex = codec.dequeueOutputBuffer(info, 10_000)
                when {
                    outIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                        val f = codec.outputFormat
                        inRate = f.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                        channels = f.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                        factor = max(1, inRate / 16000)
                        outRate = inRate / factor
                        blockSize = max(1, outRate / 50)
                    }
                    outIndex >= 0 -> {
                        val out = codec.getOutputBuffer(outIndex)!!.order(ByteOrder.LITTLE_ENDIAN)
                        out.position(info.offset)
                        out.limit(info.offset + info.size)
                        val shorts = out.asShortBuffer()
                        val frames = shorts.remaining() / channels
                        for (f in 0 until frames) {
                            var mono = 0
                            for (ch in 0 until channels) mono += shorts.get(f * channels + ch).toInt()
                            accum += mono.toDouble() / channels
                            accumN++
                            if (accumN == factor) {
                                val s = (accum / factor).toInt().coerceIn(-32768, 32767)
                                accum = 0.0
                                accumN = 0
                                outSamples++
                                if (sink != null) {
                                    sampleBuf.clear()
                                    sampleBuf.putShort(s.toShort())
                                    sink.write(sampleBuf.array(), 0, 2)
                                }
                                val v = s / 32768.0
                                blockSum += v * v
                                blockCount++
                                if (blockCount == blockSize) {
                                    blockRms.add(sqrt(blockSum / blockCount).toFloat())
                                    blockSum = 0.0
                                    blockCount = 0
                                }
                            }
                        }
                        codec.releaseOutputBuffer(outIndex, false)
                        if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outputDone = true
                    }
                }
            }
        } finally {
            codec.stop()
            codec.release()
            extractor.release()
            sink?.close()
        }
        if (blockCount > 0) blockRms.add(sqrt(blockSum / blockCount).toFloat())

        if (wav != null && wavPath != null) {
            writeWavHeader(wav, outRate, outSamples)
            val target = File(wavPath)
            target.delete()
            if (!wav.renameTo(target)) throw IllegalStateException("rename failed")
        }
        val durationMs = if (outRate > 0) outSamples * 1000 / outRate else 0L
        return mapOf("durationMs" to durationMs, "peaks" to downsample(blockRms, bars))
    }

    private fun writeWavHeader(file: File, rate: Int, samples: Long) {
        val dataBytes = samples * 2
        val h = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN)
        h.put("RIFF".toByteArray()).putInt((36 + dataBytes).toInt()).put("WAVE".toByteArray())
        h.put("fmt ".toByteArray()).putInt(16).putShort(1).putShort(1).putInt(rate).putInt(rate * 2).putShort(2).putShort(16)
        h.put("data".toByteArray()).putInt(dataBytes.toInt())
        RandomAccessFile(file, "rw").use { it.seek(0); it.write(h.array()) }
    }

    /** Same as the web's `downsample`: bucket averages normalised to the loudest, with a floor. */
    private fun downsample(values: List<Float>, n: Int): List<Double> {
        if (values.isEmpty()) return List(n) { 0.08 }
        val size = values.size.toDouble() / n
        val out = DoubleArray(n)
        for (i in 0 until n) {
            val from = (i * size).toInt()
            val to = max(from + 1, ((i + 1) * size).toInt())
            var sum = 0.0
            var count = 0
            var j = from
            while (j < to && j < values.size) {
                sum += values[j]
                count++
                j++
            }
            out[i] = if (count > 0) sum / count else 0.0
        }
        // 0.02 RMS (about -34 dBFS) is the quietest level drawn at full height, as on the web.
        val peak = max(out.maxOrNull() ?: 0.0, 0.02)
        return out.map { max(0.08, min(1.0, it / peak)) }
    }
}
