import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart' as rtc;
import 'package:livekit_client/livekit_client.dart' as lk;

/// A relay of `getRelayCredentials`.
typedef Relay = ({List<String> urls, String? username, String? credential});

/// A way to reach the other side (`IceCandidate` of the contract).
typedef Candidate = ({String candidate, String? sdpMid, int? sdpMLineIndex});

/// How a direct connection is doing.
enum PeerState {
  /// Sound goes both ways.
  connected,

  /// Gone for the moment.
  interrupted,

  /// It won't come back.
  failed,
}

/// The connection between two phones of a direct call.
abstract interface class DirectPeer {
  /// Ways to reach this phone, for the other side.
  Stream<Candidate> get candidates;

  /// Changes of the connection.
  Stream<PeerState> get states;

  /// A picture came or went.
  Stream<void> get changes;

  /// Opens the microphone, and with [video] the camera.
  Future<void> open({required bool video, required List<Relay> relays});

  /// The offer of the caller.
  Future<String> offer();

  /// Takes an offer and answers it.
  Future<String> answer(String offer);

  /// Takes the answer of the other side.
  Future<void> accept(String answer);

  /// A way to reach the other side.
  Future<void> add(Candidate candidate);

  /// The other side can take a shared screen.
  bool get canShare;

  /// The own camera.
  Object? get camera;

  /// What the other side sends.
  Object? get remote;

  /// Switches the own microphone.
  Future<void> setMicrophone({required bool on});

  /// Switches the own camera.
  Future<void> setCamera({required bool on});

  /// Front or back.
  Future<void> switchCamera();

  /// The speaker or the ear.
  Future<void> setSpeaker({required bool on});

  /// Sends the screen instead of the camera, or stops.
  Future<void> setScreen({required bool on});

  /// Closes everything.
  Future<void> close();
}

/// Somebody in a room of the media server.
typedef RoomMember = ({
  String userId,
  bool isSelf,
  bool isMicrophoneOn,
  bool isSpeaking,
  Object? camera,
  Object? screen,
});

/// What happened in a room.
enum RoomState {
  /// People or pictures changed.
  changed,

  /// The connection is gone, and comes back by itself.
  reconnecting,

  /// It is back.
  reconnected,

  /// The person was removed.
  removed,

  /// Somebody ended the room.
  deleted,

  /// The same person joined on another device.
  elsewhere,

  /// The connection is lost.
  lost,
}

/// One room of the media server (LiveKit).
abstract interface class MediaRoom {
  /// What happens.
  Stream<RoomState> get states;

  /// Who is there, the own person first.
  List<RoomMember> get members;

  /// Joins with the token of one person and call. Neither is stored or logged.
  Future<void> connect(String url, String token);

  /// Switches the own microphone.
  Future<void> setMicrophone({required bool on});

  /// Switches the own camera.
  Future<void> setCamera({required bool on});

  /// Front or back.
  Future<void> switchCamera();

  /// The speaker or the ear.
  Future<void> setSpeaker({required bool on});

  /// Shares the screen, or stops.
  Future<void> setScreen({required bool on});

  /// Leaves and frees everything.
  Future<void> leave();
}

/// Makes the connections of a call.
abstract interface class CallMedia {
  /// For a direct call.
  DirectPeer peer();

  /// For a call through the media server.
  MediaRoom room();

  /// Draws a picture of this media.
  Widget view(Object feed, {required bool mirror, required bool contain});
}

class _TrackFeed {
  const _TrackFeed(this.track);

  final lk.VideoTrack track;
}

class _StreamFeed {
  const _StreamFeed(this.renderer);

  final rtc.RTCVideoRenderer renderer;
}

class _WebRtcPeer implements DirectPeer {
  final _candidates = StreamController<Candidate>.broadcast(sync: true);
  final _states = StreamController<PeerState>.broadcast(sync: true);
  final _changes = StreamController<void>.broadcast(sync: true);
  final _localRenderer = rtc.RTCVideoRenderer();
  final _remoteRenderer = rtc.RTCVideoRenderer();
  rtc.RTCPeerConnection? _pc;
  rtc.MediaStream? _local;
  rtc.MediaStream? _screen;
  bool _video = false;
  bool _hasRemote = false;
  bool _canShare = false;
  bool _closed = false;

  @override
  Stream<Candidate> get candidates => _candidates.stream;

  @override
  Stream<PeerState> get states => _states.stream;

  @override
  Stream<void> get changes => _changes.stream;

  @override
  bool get canShare => _canShare;

  @override
  Object? get camera => _video ? _StreamFeed(_localRenderer) : null;

  @override
  Object? get remote => _hasRemote ? _StreamFeed(_remoteRenderer) : null;

  @override
  Future<void> open({required bool video, required List<Relay> relays}) async {
    _video = video;
    await _localRenderer.initialize();
    await _remoteRenderer.initialize();
    final stream = await rtc.navigator.mediaDevices.getUserMedia({
      'audio': {'echoCancellation': true, 'noiseSuppression': true},
      'video': video
          ? {'facingMode': 'user', 'width': 1280, 'height': 720}
          : false,
    });
    _local = stream;
    if (_closed) return close();
    _localRenderer.srcObject = stream;
    final pc = await rtc.createPeerConnection({
      'iceServers': [
        for (final relay in relays)
          {
            'urls': relay.urls,
            'username': ?relay.username,
            'credential': ?relay.credential,
          },
      ],
      'sdpSemantics': 'unified-plan',
    });
    _pc = pc;
    pc.onIceCandidate = (c) {
      final candidate = c.candidate;
      if (candidate == null || _closed) return;
      _candidates.add((
        candidate: candidate,
        sdpMid: c.sdpMid,
        sdpMLineIndex: c.sdpMLineIndex,
      ));
    };
    pc.onTrack = (event) async {
      if (event.track.kind != 'video' || _closed) return;
      if (event.streams.isNotEmpty) {
        _remoteRenderer.srcObject = event.streams.first;
      } else {
        // The video line may come without a stream.
        final alone = await rtc.createLocalMediaStream('remote');
        await alone.addTrack(event.track);
        _remoteRenderer.srcObject = alone;
      }
      _hasRemote = true;
      _changes.add(null);
    };
    pc.onConnectionState = (state) {
      if (_closed) return;
      switch (state) {
        case rtc.RTCPeerConnectionState.RTCPeerConnectionStateConnected:
          _states.add(PeerState.connected);
        case rtc.RTCPeerConnectionState.RTCPeerConnectionStateDisconnected:
          _states.add(PeerState.interrupted);
        case rtc.RTCPeerConnectionState.RTCPeerConnectionStateFailed:
          _states.add(PeerState.failed);
        default:
          break;
      }
    };
    for (final track in stream.getTracks()) {
      await pc.addTrack(track, stream);
    }
  }

  @override
  Future<String> offer() async {
    final pc = _pc!;
    // A video line also in a voice call: a shared screen needs no second offer.
    if (!_video) {
      await pc.addTransceiver(
        kind: rtc.RTCRtpMediaType.RTCRtpMediaTypeVideo,
        init: rtc.RTCRtpTransceiverInit(
          direction: rtc.TransceiverDirection.SendRecv,
          streams: [_local!],
        ),
      );
    }
    final offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    _canShare = true;
    return offer.sdp!;
  }

  Future<rtc.RTCRtpTransceiver?> _videoLine() async {
    final all = await _pc?.getTransceivers() ?? [];
    return all
        .where(
          (t) =>
              t.receiver.track?.kind == 'video' ||
              t.sender.track?.kind == 'video',
        )
        .firstOrNull;
  }

  @override
  Future<String> answer(String offer) async {
    final pc = _pc!;
    await pc.setRemoteDescription(rtc.RTCSessionDescription(offer, 'offer'));
    final line = await _videoLine();
    if (line != null) {
      await line.setDirection(rtc.TransceiverDirection.SendRecv);
      _canShare = true;
    }
    final answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    return answer.sdp!;
  }

  @override
  Future<void> accept(String answer) async =>
      _pc?.setRemoteDescription(rtc.RTCSessionDescription(answer, 'answer'));

  @override
  Future<void> add(Candidate candidate) async => _pc?.addCandidate(
    rtc.RTCIceCandidate(
      candidate.candidate,
      candidate.sdpMid,
      candidate.sdpMLineIndex,
    ),
  );

  @override
  Future<void> setMicrophone({required bool on}) async {
    for (final track in _local?.getAudioTracks() ?? <rtc.MediaStreamTrack>[]) {
      track.enabled = on;
    }
  }

  @override
  Future<void> setCamera({required bool on}) async {
    for (final track in _local?.getVideoTracks() ?? <rtc.MediaStreamTrack>[]) {
      track.enabled = on;
    }
  }

  @override
  Future<void> switchCamera() async {
    final track = _local?.getVideoTracks().firstOrNull;
    if (track != null) await rtc.Helper.switchCamera(track);
  }

  @override
  Future<void> setSpeaker({required bool on}) =>
      rtc.Helper.setSpeakerphoneOn(on);

  @override
  Future<void> setScreen({required bool on}) async {
    final line = await _videoLine();
    if (line == null) return;
    if (on) {
      final screen = await rtc.navigator.mediaDevices.getDisplayMedia({
        'video': true,
        'audio': false,
      });
      _screen = screen;
      await line.sender.replaceTrack(screen.getVideoTracks().first);
    } else {
      await line.sender.replaceTrack(_local?.getVideoTracks().firstOrNull);
      await _release(_screen);
      _screen = null;
    }
  }

  Future<void> _release(rtc.MediaStream? stream) async {
    for (final track in stream?.getTracks() ?? <rtc.MediaStreamTrack>[]) {
      await track.stop();
    }
    await stream?.dispose();
  }

  @override
  Future<void> close() async {
    _closed = true;
    final pc = _pc;
    _pc = null;
    await pc?.close();
    await _release(_local);
    await _release(_screen);
    _local = _screen = null;
    _localRenderer.srcObject = null;
    _remoteRenderer.srcObject = null;
    await _localRenderer.dispose();
    await _remoteRenderer.dispose();
  }
}

/// What it means that the media server disconnected; null when this phone left
/// by itself.
RoomState? disconnectedAs(lk.DisconnectReason? reason) => switch (reason) {
  lk.DisconnectReason.clientInitiated => null,
  lk.DisconnectReason.participantRemoved => RoomState.removed,
  lk.DisconnectReason.roomDeleted => RoomState.deleted,
  lk.DisconnectReason.duplicateIdentity => RoomState.elsewhere,
  _ => RoomState.lost,
};

class _LiveKitRoom implements MediaRoom {
  _LiveKitRoom() {
    _listener = _room.createListener()
      ..on<lk.RoomReconnectingEvent>((_) => _states.add(RoomState.reconnecting))
      ..on<lk.RoomReconnectedEvent>((_) => _states.add(RoomState.reconnected))
      ..on<lk.RoomDisconnectedEvent>((event) {
        final state = disconnectedAs(event.reason);
        if (state != null) _states.add(state);
      });
    _room.addListener(_changed);
  }

  final _room = lk.Room(
    roomOptions: const lk.RoomOptions(adaptiveStream: true, dynacast: true),
  );
  late final lk.EventsListener<lk.RoomEvent> _listener;
  final _states = StreamController<RoomState>.broadcast(sync: true);

  void _changed() {
    if (!_states.isClosed) _states.add(RoomState.changed);
  }

  @override
  Stream<RoomState> get states => _states.stream;

  static Object? _feed(lk.Participant p, lk.TrackSource source) {
    final publication = p.getTrackPublicationBySource(source);
    final track = publication?.track;
    return track is lk.VideoTrack && !publication!.muted
        ? _TrackFeed(track)
        : null;
  }

  @override
  List<RoomMember> get members {
    final own = _room.localParticipant;
    return [
      for (final p in <lk.Participant>[
        ?own,
        ..._room.remoteParticipants.values,
      ])
        (
          userId: p.identity,
          isSelf: p == own,
          isMicrophoneOn: p.isMicrophoneEnabled(),
          isSpeaking: p.isSpeaking,
          camera: _feed(p, lk.TrackSource.camera),
          screen: _feed(p, lk.TrackSource.screenShareVideo),
        ),
    ];
  }

  @override
  Future<void> connect(String url, String token) => _room.connect(url, token);

  @override
  Future<void> setMicrophone({required bool on}) async {
    await _room.localParticipant?.setMicrophoneEnabled(on);
  }

  @override
  Future<void> setCamera({required bool on}) async {
    await _room.localParticipant?.setCameraEnabled(on);
  }

  @override
  Future<void> switchCamera() async {
    final track = _room.localParticipant
        ?.getTrackPublicationBySource(lk.TrackSource.camera)
        ?.track;
    if (track != null) await rtc.Helper.switchCamera(track.mediaStreamTrack);
  }

  @override
  Future<void> setSpeaker({required bool on}) =>
      lk.AudioManager.instance.setSpeakerOutputPreferred(on);

  @override
  Future<void> setScreen({required bool on}) async {
    await _room.localParticipant?.setScreenShareEnabled(on);
  }

  @override
  Future<void> leave() async {
    _room.removeListener(_changed);
    await _listener.dispose();
    await _states.close();
    await _room.disconnect();
    await _room.dispose();
  }
}

/// [CallMedia] with WebRTC and LiveKit.
class WebRtcCallMedia implements CallMedia {
  /// Holds nothing itself.
  const WebRtcCallMedia();

  @override
  DirectPeer peer() => _WebRtcPeer();

  @override
  MediaRoom room() => _LiveKitRoom();

  @override
  Widget view(Object feed, {required bool mirror, required bool contain}) =>
      switch (feed) {
        _TrackFeed(:final track) => lk.VideoTrackRenderer(
          track,
          key: ValueKey(track.sid ?? track.mediaStreamTrack.id),
          fit: contain ? lk.VideoViewFit.contain : lk.VideoViewFit.cover,
          mirrorMode: mirror
              ? lk.VideoViewMirrorMode.mirror
              : lk.VideoViewMirrorMode.off,
        ),
        _StreamFeed(:final renderer) => rtc.RTCVideoView(
          renderer,
          mirror: mirror,
          objectFit: contain
              ? rtc.RTCVideoViewObjectFit.RTCVideoViewObjectFitContain
              : rtc.RTCVideoViewObjectFit.RTCVideoViewObjectFitCover,
        ),
        _ => const SizedBox.shrink(),
      };
}

/// The media of calls; tests override it.
final callMediaProvider = Provider<CallMedia>((ref) => const WebRtcCallMedia());
