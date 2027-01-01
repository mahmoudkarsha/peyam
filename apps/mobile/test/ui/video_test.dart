import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/data/repositories/media/media_repository.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/messages/widgets/media_screens.dart';
import 'package:video_player_platform_interface/video_player_platform_interface.dart';

import '../../testing/fakes/media_repository_fake.dart';

/// Every link is a new one.
class _Links extends MediaRepositoryFake {
  int given = 0;

  @override
  Future<String> link(String fileId) async =>
      'https://files.example/$fileId?link=${++given}';
}

/// Players that a test drives by hand. The ID of each is its number.
class _Players extends VideoPlayerPlatform {
  final links = <String>[];
  final calls = <String>[];
  final _events = <StreamController<VideoEvent>>[];
  Duration position = Duration.zero;

  /// The newest player can't go on.
  void fail() => _events.last.addError(
    PlatformException(code: 'VideoError', message: 'The link is too old'),
  );

  @override
  Future<void> init() async {}

  @override
  Future<int?> createWithOptions(VideoCreationOptions options) async {
    links.add(options.dataSource.uri!);
    final events = StreamController<VideoEvent>();
    events.add(
      VideoEvent(
        eventType: VideoEventType.initialized,
        duration: const Duration(minutes: 30),
        size: const Size(160, 90),
      ),
    );
    _events.add(events);
    return _events.length - 1;
  }

  @override
  Stream<VideoEvent> videoEventsFor(int playerId) => _events[playerId].stream;

  @override
  Future<Duration> getPosition(int playerId) async => position;

  @override
  Future<void> play(int playerId) async => calls.add('play $playerId');

  @override
  Future<void> pause(int playerId) async => calls.add('pause $playerId');

  @override
  Future<void> seekTo(int playerId, Duration position) async =>
      calls.add('seek $playerId ${position.inSeconds}');

  @override
  Future<void> dispose(int playerId) async => calls.add('dispose $playerId');

  @override
  Future<void> setLooping(int playerId, bool looping) async {}

  @override
  Future<void> setVolume(int playerId, double volume) async {}

  @override
  Future<void> setPlaybackSpeed(int playerId, double speed) async {}

  @override
  Widget buildViewWithOptions(VideoViewOptions options) =>
      const SizedBox.expand();
}

void main() {
  late _Players players;

  Future<void> open(WidgetTester tester) async {
    players = _Players();
    VideoPlayerPlatform.instance = players;
    await tester.pumpWidget(
      ProviderScope(
        overrides: [mediaRepositoryProvider.overrideWithValue(_Links())],
        child: const MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          home: VideoScreen(
            file: FileRef(
              id: 'film',
              name: 'film.mp4',
              contentType: 'video/mp4',
              sizeBytes: 9,
            ),
          ),
        ),
      ),
    );
    // The texts, the link and the player each take a turn.
    for (var turn = 0; turn < 6; turn++) {
      await tester.pump();
    }
    expect(players.calls.last, 'play 0');
  }

  testWidgets('a video goes on with a new link when the old one has ended', (
    tester,
  ) async {
    await open(tester);
    players.position = const Duration(seconds: 290);
    await tester.pump(const Duration(minutes: 5));
    await tester.pump(const Duration(seconds: 1));

    players.fail();
    for (var turn = 0; turn < 6; turn++) {
      await tester.pump();
    }

    expect(players.links, [
      'https://files.example/film?link=1',
      'https://files.example/film?link=2',
    ]);
    expect(players.calls, containsAllInOrder(['seek 1 290', 'play 1']));
    expect(find.byTooltip('Pause'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('a broken video is said at once', (tester) async {
    await open(tester);

    players.fail();
    await tester.pump();
    await tester.pump();

    expect(players.links, hasLength(1));
    expect(find.byIcon(Icons.videocam_off), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });
}
