import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import '../../core/api.dart';

/// Bars drawn for a voice note (recording preview and message bubble), as on the web.
const kWaveBars = 44;

/// A playable voice note: a local file, its waveform and its length (when known).
class VoiceSource {
  const VoiceSource({required this.path, this.peaks, this.duration});
  final String path;
  final List<double>? peaks;
  final Duration? duration;
}

const _channel = MethodChannel('messenger/audio');

/// Downloads stored voice notes once (with the bearer header) and decodes them on Android
/// into a waveform, an exact duration and a seekable WAV copy. Browser WebM recordings carry
/// neither a duration nor a seek index, so playing the decoded WAV is what makes seeking work.
/// Elsewhere (iOS) the original file is played and the bubble shows placeholder bars.
class VoiceCache {
  VoiceCache._();
  static final instance = VoiceCache._();

  final _pending = <String, Future<VoiceSource>>{};
  Directory? _dir;

  Future<Directory> _cacheDir() async {
    if (_dir != null) return _dir!;
    final base = await getApplicationCacheDirectory();
    final d = Directory('${base.path}${Platform.pathSeparator}voice');
    if (!d.existsSync()) d.createSync(recursive: true);
    return _dir = d;
  }

  Future<VoiceSource> load(Api api, String fileId) {
    final existing = _pending[fileId];
    if (existing != null) return existing;
    final f = _load(api, fileId);
    _pending[fileId] = f;
    f.catchError((Object _) {
      _pending.remove(fileId);
      return const VoiceSource(path: '');
    });
    return f;
  }

  Future<VoiceSource> _load(Api api, String fileId) async {
    final dir = await _cacheDir();
    final sep = Platform.pathSeparator;
    final raw = File('${dir.path}$sep$fileId.audio');
    final wav = File('${dir.path}$sep$fileId.wav');
    final meta = File('${dir.path}$sep$fileId.json');

    if (meta.existsSync() && wav.existsSync()) {
      try {
        final j = jsonDecode(await meta.readAsString()) as Map<String, dynamic>;
        return VoiceSource(
          path: wav.path,
          peaks: (j['peaks'] as List).map((e) => (e as num).toDouble()).toList(),
          duration: Duration(milliseconds: (j['durationMs'] as num).toInt()),
        );
      } catch (_) {
        // Rebuild below.
      }
    }

    if (!raw.existsSync()) {
      final part = File('${raw.path}.part');
      await api.dio.download(api.fileUrl(fileId), part.path, options: Options(headers: {'accept': '*/*'}));
      await part.rename(raw.path);
    }

    if (Platform.isAndroid) {
      try {
        final res = await _channel.invokeMapMethod<String, dynamic>('decode', {
          'path': raw.path,
          'wavPath': wav.path,
          'bars': kWaveBars,
        });
        if (res != null) {
          final peaks = (res['peaks'] as List).map((e) => (e as num).toDouble()).toList();
          final ms = (res['durationMs'] as num).toInt();
          await meta.writeAsString(jsonEncode({'peaks': peaks, 'durationMs': ms}));
          return VoiceSource(path: wav.path, peaks: peaks, duration: Duration(milliseconds: ms));
        }
      } on PlatformException {
        // Unsupported codec: play the original file.
      } on MissingPluginException {
        // Older build without the decoder.
      }
    }
    return VoiceSource(path: raw.path);
  }

}

/// Same as the web's `downsample`: bucket averages normalised to the loudest bar, with a floor.
/// [minPeak] is the quietest level treated as full height, so near-silence stays flat.
List<double> downsample(List<double> values, [int n = kWaveBars, double minPeak = 1e-6]) {
  if (values.isEmpty) return List.filled(n, 0.08);
  final size = values.length / n;
  final out = <double>[];
  for (var i = 0; i < n; i++) {
    final from = (i * size).floor();
    final to = ((i + 1) * size).floor().clamp(from + 1, 1 << 30);
    var sum = 0.0;
    var count = 0;
    for (var j = from; j < to && j < values.length; j++) {
      sum += values[j];
      count++;
    }
    out.add(count == 0 ? 0 : sum / count);
  }
  final max = out.fold<double>(minPeak, (a, b) => b > a ? b : a);
  return out.map((v) => (v / max).clamp(0.08, 1.0)).toList();
}

/// Placeholder bars while a waveform loads, stable per id (the web's `placeholderPeaks`).
List<double> placeholderPeaks(String id) {
  var h = 2166136261;
  for (final c in id.codeUnits) {
    h = ((h ^ c) * 16777619) & 0xffffffff;
  }
  return List.generate(kWaveBars, (i) {
    h = ((((h ^ (h >> 13)) * 0x5bd1e995) & 0xffffffff) + i) & 0xffffffff;
    return 0.25 + (h % 1000) / 1600;
  });
}

/// m:ss (or h:mm:ss).
String formatClock(Duration d) {
  final s = d.inSeconds < 0 ? 0 : d.inSeconds;
  final h = s ~/ 3600, m = (s % 3600) ~/ 60, ss = (s % 60).toString().padLeft(2, '0');
  return h > 0 ? '$h:${m.toString().padLeft(2, '0')}:$ss' : '$m:$ss';
}
