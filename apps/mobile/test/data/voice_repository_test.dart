import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/voice/voice_repository_local.dart';
import 'package:mobile/data/services/file_transfer.dart';
import 'package:mobile/domain/models/media.dart';
import 'package:mobile/shared/files/attachment_source.dart';

import '../../testing/app.dart';
import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/audio_fake.dart';

void main() {
  late Directory folder;
  late RecorderFake recorder;
  late PlayerFake player;
  late AudioDecoderFake decoder;
  late ApiAdapter api;
  late ApiAdapter storage;
  late VoiceRepositoryLocal voice;

  setUp(() async {
    folder = await Directory.systemTemp.createTemp('voice');
    recorder = RecorderFake();
    player = PlayerFake();
    decoder = AudioDecoderFake();
    api = ApiAdapter({
      'GET /v1/files/f1/content': const Answer(null, 302, {
        'location': ['https://storage.example.com/f1'],
      }),
    });
    storage = ApiAdapter();
    voice = VoiceRepositoryLocal(
      recorder: recorder,
      player: player,
      decoder: decoder,
      transfer: FileTransfer(
        api: Dio(BaseOptions(baseUrl: 'https://api.example.com'))
          ..httpClientAdapter = api,
        storage: Dio()..httpClientAdapter = storage,
      ),
      directory: () async => folder,
      settings: await testSettings(),
    );
    addTearDown(() async {
      await voice.dispose();
      await folder.delete(recursive: true);
    });
  });

  const source = VoiceSource(path: '/notes/a.wav');
  const other = VoiceSource(
    path: '/notes/b.wav',
    duration: Duration(seconds: 5),
  );

  test('a recording keeps its file and how loud it was', () async {
    final heard = <double>[];
    voice.levels.listen(heard.add);

    await voice.startRecording();
    recorder.hear(0.5);
    await voice.pauseRecording();
    // Nothing counts while it waits.
    recorder.hear(1);
    await voice.resumeRecording();
    recorder.hear(0.25);
    final clip = await voice.stopRecording();
    await pumpEventQueue();

    expect(heard, [0.5, 0.25]);
    expect(File(clip!.path).existsSync(), isTrue);
    expect(voice.sizeOf(clip), 5);
    expect(clip.peaks, hasLength(44));
    expect(clip.peaks.first, 1);
    expect(clip.peaks.last, 0.5);
    expect(recorder.calls, ['start', 'pause', 'resume', 'stop']);
    expect(await voice.stopRecording(), isNull);

    await voice.delete(clip);
    expect(voice.sizeOf(clip), 0);
  });

  test('a cancelled recording leaves no file', () async {
    await voice.startRecording();

    await voice.cancelRecording();

    final left = folder.listSync(recursive: true).whereType<File>();
    expect(left, isEmpty);
    await voice.cancelRecording();
  });

  test('without the microphone nothing is recorded', () async {
    recorder.isAllowed = false;

    await expectLater(
      voice.startRecording(),
      throwsA(isA<PermissionRefused>()),
    );
    expect(recorder.calls, isEmpty);
  });

  test('a stored note is loaded once and read as a waveform', () async {
    decoder.result = (peaks: [0.5], duration: const Duration(seconds: 3));

    final first = await voice.load('f1');

    expect(first.path, endsWith('f1.wav'));
    expect(first.peaks, [0.5]);
    expect(first.duration, const Duration(seconds: 3));

    // The second time it is on the phone already.
    File(first.path.replaceAll('.wav', '.audio')).createSync(recursive: true);
    decoder.result = null;
    final second = await voice.load('f1');

    expect(second.path, endsWith('f1.audio'));
    expect(second.peaks, isNull);
    expect(storage.requests, hasLength(1));
  });

  test('a note plays, pauses and goes on', () async {
    await voice.toggle('a', source);
    player.at(const Duration(seconds: 4));

    expect(voice.playback.isPlaying, isTrue);
    expect(voice.playback.position, const Duration(seconds: 4));
    expect(voice.playback.duration, const Duration(seconds: 30));

    await voice.toggle('a', source);
    expect(voice.playback.isPlaying, isFalse);
    player.at(const Duration(seconds: 9));
    expect(voice.playback.position, const Duration(seconds: 4));

    await voice.toggle('a', source);
    await voice.stop();
    expect(voice.playback.isPlaying, isFalse);
    expect(player.calls.where((c) => c.startsWith('open')), hasLength(1));
  });

  test('another note stops the first, which remembers its place', () async {
    await voice.toggle('a', source);
    player.at(const Duration(seconds: 4));

    await voice.toggle('b', other);
    expect(voice.playback.id, 'b');
    expect(voice.playback.duration, const Duration(seconds: 5));

    await voice.toggle('a', source);
    expect(player.calls, contains('open a.wav 4'));
  });

  test('a note that ended starts at the beginning', () async {
    await voice.toggle('a', source);
    player
      ..at(const Duration(seconds: 30))
      ..finish();
    await pumpEventQueue();

    expect(voice.playback.isPlaying, isFalse);
    expect(voice.playback.position, Duration.zero);
    expect(player.calls, containsAllInOrder(['pause', 'seek 0']));
  });

  test('jumping works in the loaded note and in another one', () async {
    await voice.seek('a', source, const Duration(seconds: 7));
    expect(player.calls, contains('open a.wav 7'));

    await voice.seek('a', source, const Duration(seconds: 2));
    expect(voice.playback.position, const Duration(seconds: 2));
    expect(player.calls.last, 'seek 2');
  });

  test('the speed goes round and is kept', () async {
    final speeds = <double>[];
    await voice.nextSpeed();
    await voice.toggle('a', source);
    voice.playbacks.listen((p) => speeds.add(p.speed));
    await voice.nextSpeed();
    await voice.nextSpeed();

    expect(speeds, [2.0, 1.0]);
    expect(player.calls, containsAllInOrder(['speed 1.5', 'speed 2.0']));
    expect(voice.playback.speed, 1.0);
  });

  test('a waveform without sound is flat', () {
    expect(VoiceRepositoryLocal.bars([], 3), [0.08, 0.08, 0.08]);
    expect(VoiceRepositoryLocal.bars([0.1], 2), [0.2, 0.2]);
  });
}
