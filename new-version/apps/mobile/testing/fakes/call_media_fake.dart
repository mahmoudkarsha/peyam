import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:mobile/data/services/call_media.dart';

/// A picture that is only a word.
class FakeFeed {
  /// With a name for the test.
  const FakeFeed(this.name);

  /// What it is.
  final String name;
}

/// A direct connection that a test drives by hand.
class DirectPeerFake implements DirectPeer {
  final _candidates = StreamController<Candidate>.broadcast(sync: true);
  final _states = StreamController<PeerState>.broadcast(sync: true);
  final _changes = StreamController<void>.broadcast(sync: true);

  /// What was called, in order.
  final calls = <String>[];

  /// The relays it was opened with.
  List<Relay> relays = const [];

  /// This phone found a way to be reached.
  void find(String candidate) =>
      _candidates.add((candidate: candidate, sdpMid: '0', sdpMLineIndex: 0));

  /// The connection changes.
  void change(PeerState state) => _states.add(state);

  @override
  Stream<Candidate> get candidates => _candidates.stream;

  @override
  Stream<PeerState> get states => _states.stream;

  @override
  Stream<void> get changes => _changes.stream;

  @override
  Future<void> open({required bool video, required List<Relay> relays}) async {
    this.relays = relays;
    calls.add('open $video');
  }

  @override
  Future<String> offer() async => 'offer-sdp';

  @override
  Future<String> answer(String offer) async {
    calls.add('answer $offer');
    return 'answer-sdp';
  }

  @override
  Future<void> accept(String answer) async => calls.add('accept $answer');

  @override
  Future<void> add(Candidate candidate) async =>
      calls.add('add ${candidate.candidate}');

  @override
  bool get canShare => true;

  @override
  Object? get camera => null;

  @override
  Object? get remote => null;

  @override
  Future<void> setMicrophone({required bool on}) async =>
      calls.add('microphone $on');

  @override
  Future<void> setCamera({required bool on}) async => calls.add('camera $on');

  @override
  Future<void> switchCamera() async => calls.add('switchCamera');

  @override
  Future<void> setSpeaker({required bool on}) async => calls.add('speaker $on');

  @override
  Future<void> setScreen({required bool on}) async => calls.add('screen $on');

  @override
  Future<void> close() async => calls.add('close');
}

/// A room that a test drives by hand.
class MediaRoomFake implements MediaRoom {
  final _states = StreamController<RoomState>.broadcast(sync: true);

  /// What was called, in order.
  final calls = <String>[];

  /// The other people in it.
  var others = <String>[];

  var _microphone = false;
  var _camera = false;

  /// Something happens.
  void happen(RoomState state) => _states.add(state);

  @override
  Stream<RoomState> get states => _states.stream;

  @override
  List<RoomMember> get members => [
    (
      userId: 'me',
      isSelf: true,
      isMicrophoneOn: _microphone,
      isSpeaking: false,
      camera: _camera ? const FakeFeed('own') : null,
      screen: null,
    ),
    for (final id in others)
      (
        userId: id,
        isSelf: false,
        isMicrophoneOn: true,
        isSpeaking: false,
        camera: null,
        screen: null,
      ),
  ];

  @override
  Future<void> connect(String url, String token) async =>
      calls.add('connect $url');

  @override
  Future<void> setMicrophone({required bool on}) async {
    _microphone = on;
    calls.add('microphone $on');
  }

  @override
  Future<void> setCamera({required bool on}) async {
    _camera = on;
    calls.add('camera $on');
  }

  @override
  Future<void> switchCamera() async => calls.add('switchCamera');

  @override
  Future<void> setSpeaker({required bool on}) async => calls.add('speaker $on');

  @override
  Future<void> setScreen({required bool on}) async => calls.add('screen $on');

  @override
  Future<void> leave() async => calls.add('leave');
}

/// Gives the same connections every time, so the test has them.
class CallMediaFake implements CallMedia {
  /// The direct connection.
  var direct = DirectPeerFake();

  /// The room.
  var media = MediaRoomFake();

  /// How many of each were made.
  int peers = 0, rooms = 0;

  @override
  DirectPeer peer() {
    peers++;
    return direct;
  }

  @override
  MediaRoom room() {
    rooms++;
    return media;
  }

  @override
  Widget view(Object feed, {required bool mirror, required bool contain}) =>
      const SizedBox.expand();
}
