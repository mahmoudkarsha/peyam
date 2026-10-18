import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart';
import 'package:livekit_client/livekit_client.dart' as lk;

import '../core/api.dart';
import '../core/call_platform.dart';
import '../core/models.dart';
import '../core/socket.dart';
import 'chat.dart';
import 'session.dart';

/// One store for both media paths. The server picks the path (`call:start` / `call:join` acks):
/// - p2p: 1:1 WebRTC through our signaling (call:invite/answer/ice), RTCPeerConnection below.
/// - sfu: a LiveKit room (group calls, and every call while the org records calls).
/// Port of the web app's `stores/calls.ts`; the UI only talks to the actions here.

enum CallStatus {
  idle,

  /// Ringing the other side (1:1).
  outgoing,
  incoming,

  /// SFU join token in hand, waiting for the user to accept the "this call is recorded" notice.
  prejoin,
  connecting,
  active,
}

enum CallMode { p2p, sfu }

/// One participant of an SFU call, as the UI renders it.
class CallTile {
  const CallTile({required this.userId, required this.isLocal, required this.micOn, this.camTrack, this.screenTrack, this.speaking = false});
  final String userId;
  final bool isLocal;
  final bool micOn;
  final lk.VideoTrack? camTrack;
  final lk.VideoTrack? screenTrack;
  final bool speaking;
}

/// Why a call ended; `error` is set when it failed (shown with its error code).
class CallEnd {
  const CallEnd(this.reason, [this.error]);
  final String reason;
  final Object? error;
}

// ---------------------------------------------------------------------------
// Pure decisions (unit tested)
// ---------------------------------------------------------------------------

enum StartRoute { p2p, sfu, joinExisting, fail }

/// What to do after `call:start`: the ack's mode, or the error code when it failed.
/// A server without `call:start` never acks (TIMEOUT): 1:1 calls then fall back to P2P.
StartRoute routeForStart({CallJoinResponse? res, String? errorCode, required bool isGroup}) {
  if (res != null) return res.isSfu ? StartRoute.sfu : StartRoute.p2p;
  if (errorCode == 'CALL_IN_PROGRESS') return StartRoute.joinExisting;
  if (errorCode == 'TIMEOUT' && !isGroup) return StartRoute.p2p;
  return StartRoute.fail;
}

/// Recorded calls show "This call is recorded" before any media is published,
/// unless the user already saw the notice (e.g. on the incoming-call screen).
bool needsPrejoin({required bool recorded, required bool consented}) => recorded && !consented;

/// The callId the server attached to a CALL_IN_PROGRESS error, if any.
String? existingCallIdFrom(SocketAckException e) {
  final id = e.data['callId'];
  return id is String && id.isNotEmpty ? id : null;
}

String endReasonFor(lk.DisconnectReason? reason) => switch (reason) {
      lk.DisconnectReason.participantRemoved => 'removed',
      lk.DisconnectReason.roomDeleted => 'ended-by-host',
      lk.DisconnectReason.clientInitiated => 'ended',
      _ => 'failed',
    };

/// Above this many tiles the group grid switches to a speaker view.
const gridMaxTiles = 6;

enum GroupLayout { grid, speaker, stage }

GroupLayout groupLayoutFor({required int tiles, required bool hasScreenShare}) =>
    hasScreenShare ? GroupLayout.stage : (tiles > gridMaxTiles ? GroupLayout.speaker : GroupLayout.grid);

/// Moderation is offered to the call host, group admins and org owners/admins (the server enforces it).
bool canModerateCall({required String? hostId, required String me, required String? conversationRole, required bool isOrgAdmin}) =>
    hostId == me || conversationRole == 'admin' || isOrgAdmin;

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const Object _u = Object();

class CallState {
  const CallState({
    this.status = CallStatus.idle,
    this.mode,
    this.callId,
    this.conversationId,
    this.peerUserId,
    this.isGroup = false,
    this.video = false,
    this.hostId,
    this.recorded = false,
    this.recording = false,
    this.tiles = const [],
    this.activeSpeakerId,
    this.participantIds = const [],
    this.muted = false,
    this.cameraOff = false,
    this.speaker = false,
    this.sharing = false,
    this.screenSharerId,
    this.peerCanShare = false,
    this.startedAt,
    this.active = const {},
  });

  final CallStatus status;
  final CallMode? mode;
  final String? callId;
  final String? conversationId;

  /// The other user of a 1:1 call.
  final String? peerUserId;

  /// Group call (grid view) rather than 1:1.
  final bool isGroup;
  final bool video;

  /// Who started the call (moderation rights in the UI; the server enforces them).
  final String? hostId;

  /// The server says this call is recorded.
  final bool recorded;

  /// Live recording state (`call:recording`); starts equal to [recorded].
  final bool recording;

  /// SFU participants (local first).
  final List<CallTile> tiles;
  final String? activeSpeakerId;
  final List<String> participantIds;
  final bool muted;
  final bool cameraOff;
  final bool speaker;

  /// I am sharing my screen.
  final bool sharing;

  /// Who shares a screen right now (me, the peer, or a group member).
  final String? screenSharerId;

  /// P2P: the peer negotiated a video transceiver, so replaceTrack sharing works.
  final bool peerCanShare;
  final DateTime? startedAt;

  /// SFU calls in my conversations, by conversationId (the "Join" banners).
  final Map<String, ActiveCall> active;

  bool get isSfu => mode == CallMode.sfu;

  CallState copyWith({
    CallStatus? status,
    Object? mode = _u,
    Object? callId = _u,
    Object? conversationId = _u,
    Object? peerUserId = _u,
    bool? isGroup,
    bool? video,
    Object? hostId = _u,
    bool? recorded,
    bool? recording,
    List<CallTile>? tiles,
    Object? activeSpeakerId = _u,
    List<String>? participantIds,
    bool? muted,
    bool? cameraOff,
    bool? speaker,
    bool? sharing,
    Object? screenSharerId = _u,
    bool? peerCanShare,
    Object? startedAt = _u,
    Map<String, ActiveCall>? active,
  }) =>
      CallState(
        status: status ?? this.status,
        mode: identical(mode, _u) ? this.mode : mode as CallMode?,
        callId: identical(callId, _u) ? this.callId : callId as String?,
        conversationId: identical(conversationId, _u) ? this.conversationId : conversationId as String?,
        peerUserId: identical(peerUserId, _u) ? this.peerUserId : peerUserId as String?,
        isGroup: isGroup ?? this.isGroup,
        video: video ?? this.video,
        hostId: identical(hostId, _u) ? this.hostId : hostId as String?,
        recorded: recorded ?? this.recorded,
        recording: recording ?? this.recording,
        tiles: tiles ?? this.tiles,
        activeSpeakerId: identical(activeSpeakerId, _u) ? this.activeSpeakerId : activeSpeakerId as String?,
        participantIds: participantIds ?? this.participantIds,
        muted: muted ?? this.muted,
        cameraOff: cameraOff ?? this.cameraOff,
        speaker: speaker ?? this.speaker,
        sharing: sharing ?? this.sharing,
        screenSharerId: identical(screenSharerId, _u) ? this.screenSharerId : screenSharerId as String?,
        peerCanShare: peerCanShare ?? this.peerCanShare,
        startedAt: identical(startedAt, _u) ? this.startedAt : startedAt as DateTime?,
        active: active ?? this.active,
      );
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

class CallController extends Notifier<CallState> {
  // P2P
  RTCPeerConnection? _pc;
  MediaStream? local;
  MediaStream? remote;
  MediaStreamTrack? _remoteVideoTrack;
  MediaStream? _screen;
  final RTCVideoRenderer localRenderer = RTCVideoRenderer();
  final RTCVideoRenderer remoteRenderer = RTCVideoRenderer();
  bool _renderersReady = false;
  String? _remoteOffer;
  final List<RTCIceCandidate> _pendingLocal = [];
  final List<RTCIceCandidate> _pendingRemote = [];

  // SFU
  lk.Room? _room;
  lk.EventsListener<lk.RoomEvent>? _roomListener;
  CallJoinResponse? _pendingJoin;
  bool _sfuSharing = false;

  StreamSubscription<(String, Map<String, dynamic>)>? _sub;

  /// Emitted when a call ends (the UI shows the reason, CallKit is dismissed).
  final ended = StreamController<CallEnd>.broadcast();

  @override
  CallState build() {
    final chat = ref.read(chatProvider.notifier);
    _sub = chat.callEvents.stream.listen((e) => unawaited(_onEvent(e).catchError((Object err) => debugPrint('call event ${e.$1}: $err'))));
    // Join banners: reload the running calls whenever the socket (re)connects.
    ref.listen(chatProvider.select((s) => s.connected), fireImmediately: true, (_, connected) {
      if (connected) unawaited(loadActive());
    });
    ref.onDispose(() {
      _sub?.cancel();
      unawaited(_cleanup(null));
    });
    return const CallState();
  }

  ChatSocket? get _socketOrNull => ref.read(chatProvider.notifier).socket;
  ChatSocket get _socket => _socketOrNull!;
  Api get _api => ref.read(sessionProvider).api!;
  String get _me => ref.read(sessionProvider).me?.userId ?? '';

  /// P2P: the remote side has a video track to show (camera or screen).
  bool get hasRemoteVideoTrack => _remoteVideoTrack != null || (remote?.getVideoTracks().isNotEmpty ?? false);

  ({bool isGroup, String? peer}) _conversationInfo(String? conversationId) {
    final c = conversationId == null ? null : ref.read(chatProvider).conversations[conversationId];
    if (c == null) return (isGroup: false, peer: null);
    return (isGroup: !c.isDirect, peer: c.peerId(_me));
  }

  void _touch() => state = state.copyWith();

  Future<void> _ensureRenderers() async {
    if (_renderersReady) return;
    await localRenderer.initialize();
    await remoteRenderer.initialize();
    _renderersReady = true;
  }

  /// Android foreground service / iOS audio session, with a localized notification.
  Future<void> _platformSession() {
    final t = ref.read(tProvider);
    final title = t(state.isGroup ? 'call.groupCall' : (state.video ? 'call.video' : 'call.voice'));
    final text = state.sharing || _screen != null || _sfuSharing
        ? t('call.youAreSharing')
        : (state.recording ? t('call.recordingNotice') : t('call.inProgress'));
    return CallPlatform.start(
      title: title,
      text: text,
      video: state.video,
      screen: state.sharing || _screen != null || _sfuSharing,
      // LiveKit manages the iOS audio session itself.
      manageIosAudio: !state.isSfu,
    );
  }

  Future<void> _screenService(bool on) {
    final t = ref.read(tProvider);
    return CallPlatform.start(
      title: t(state.isGroup ? 'call.groupCall' : (state.video ? 'call.video' : 'call.voice')),
      text: on ? t('call.youAreSharing') : t('call.inProgress'),
      video: state.video,
      screen: on,
      manageIosAudio: !state.isSfu,
    );
  }

  // -------------------------------------------------------------- P2P ----

  Future<List<Map<String, dynamic>>> _iceServers() async {
    try {
      final res = await _api.get<Map<String, dynamic>>('/calls/turn-credentials');
      return (res['iceServers'] as List).map((e) => Map<String, dynamic>.from(e as Map)).toList();
    } catch (_) {
      return [];
    }
  }

  Future<RTCPeerConnection> _createPeer() async {
    final pc = await createPeerConnection({'iceServers': await _iceServers(), 'sdpSemantics': 'unified-plan'});
    pc.onIceCandidate = (c) {
      if (c.candidate == null) return;
      final id = state.callId;
      if (id != null) {
        _sendIce(id, c);
      } else {
        _pendingLocal.add(c);
      }
    };
    pc.onTrack = (event) {
      if (event.streams.isNotEmpty) remote = event.streams.first;
      // The always-negotiated video transceiver may come without a stream (web callers).
      if (event.track.kind == 'video') _remoteVideoTrack = event.track;
      unawaited(_attachRemote());
      _touch();
    };
    pc.onConnectionState = (s) {
      if (s == RTCPeerConnectionState.RTCPeerConnectionStateConnected) {
        state = state.copyWith(status: CallStatus.active, startedAt: state.startedAt ?? DateTime.now());
      } else if (s == RTCPeerConnectionState.RTCPeerConnectionStateFailed) {
        hangup();
      }
    };
    return pc;
  }

  Future<void> _attachRemote() async {
    final s = remote;
    if (s == null || !_renderersReady) return;
    final vt = _remoteVideoTrack;
    try {
      if (vt != null && !s.getVideoTracks().any((x) => x.id == vt.id)) {
        await remoteRenderer.setSrcObject(stream: s, trackId: vt.id);
      } else {
        remoteRenderer.srcObject = s;
      }
    } catch (e) {
      debugPrint('remote renderer: $e');
    }
  }

  void _sendIce(String callId, RTCIceCandidate c) {
    _socket.emit('call:ice', {
      'callId': callId,
      'candidate': {'candidate': c.candidate, 'sdpMid': c.sdpMid, 'sdpMLineIndex': c.sdpMLineIndex},
    });
  }

  Future<MediaStream> _media(bool video) => navigator.mediaDevices.getUserMedia({
        'audio': {'echoCancellation': true, 'noiseSuppression': true},
        'video': video ? {'facingMode': 'user', 'width': 1280, 'height': 720} : false,
      });

  /// The P2P video transceiver (always negotiated, even in voice calls).
  Future<RTCRtpTransceiver?> _videoTransceiver() async {
    final pc = _pc;
    if (pc == null) return null;
    final list = await pc.getTransceivers();
    return list.where((t) => t.receiver.track?.kind == 'video' || t.sender.track?.kind == 'video').firstOrNull;
  }

  Future<void> _startP2p(String conversationId, bool video) async {
    await _ensureRenderers();
    final stream = await _media(video);
    if (state.conversationId != conversationId) {
      for (final t in stream.getTracks()) {
        await t.stop();
      }
      await stream.dispose();
      return;
    }
    local = stream;
    localRenderer.srcObject = stream;
    _pc = await _createPeer();
    for (final t in stream.getTracks()) {
      await _pc!.addTrack(t, stream);
    }
    // Always negotiate video, even in voice calls, so a screen share needs no renegotiation.
    if (stream.getVideoTracks().isEmpty) {
      await _pc!.addTransceiver(
        kind: RTCRtpMediaType.RTCRtpMediaTypeVideo,
        init: RTCRtpTransceiverInit(direction: TransceiverDirection.SendRecv, streams: [stream]),
      );
    }
    final offer = await _pc!.createOffer();
    await _pc!.setLocalDescription(offer);
    await Helper.setSpeakerphoneOn(video);
    await _platformSession();
    final res = await _socket.request('call:invite', {'conversationId': conversationId, 'video': video, 'sdp': offer.sdp});
    final callId = (res as Map)['callId'].toString();
    // The caller can always send on its video transceiver.
    state = state.copyWith(callId: callId, peerCanShare: true);
    for (final c in _pendingLocal) {
      _sendIce(callId, c);
    }
    _pendingLocal.clear();
  }

  Future<void> _acceptP2p() async {
    final offer = _remoteOffer;
    final callId = state.callId;
    if (offer == null || callId == null) return;
    state = state.copyWith(status: CallStatus.connecting, speaker: state.video);
    try {
      await _ensureRenderers();
      local = await _media(state.video);
      localRenderer.srcObject = local;
      _pc = await _createPeer();
      for (final t in local!.getTracks()) {
        await _pc!.addTrack(t, local!);
      }
      await _pc!.setRemoteDescription(RTCSessionDescription(offer, 'offer'));
      // New callers always offer video; make our side sendable for replaceTrack screen sharing.
      final vt = await _videoTransceiver();
      if (vt != null && await vt.getDirection() != TransceiverDirection.SendRecv) {
        await vt.setDirection(TransceiverDirection.SendRecv);
      }
      state = state.copyWith(peerCanShare: RegExp(r'^m=video ', multiLine: true).hasMatch(offer) && vt != null);
      await _flushRemote();
      final answer = await _pc!.createAnswer();
      await _pc!.setLocalDescription(answer);
      await Helper.setSpeakerphoneOn(state.video);
      await _platformSession();
      await _socket.request('call:answer', {'callId': callId, 'sdp': answer.sdp});
      state = state.copyWith(startedAt: DateTime.now());
    } catch (e) {
      _socketOrNull?.emit('call:end', {'callId': callId});
      await _cleanup('error', error: e);
    }
  }

  Future<void> _startP2pShare() async {
    final callId = state.callId;
    final vt = await _videoTransceiver();
    if (callId == null || vt == null) throw SocketAckException('Screen sharing is not available in this call', 'SCREEN_SHARE_UNSUPPORTED');
    if (!await CallPlatform.requestScreenCapture()) return;
    await _screenService(true);
    MediaStream display;
    try {
      display = await navigator.mediaDevices.getDisplayMedia({'video': true, 'audio': false});
    } catch (e) {
      await _screenService(false);
      rethrow;
    }
    final track = display.getVideoTracks().firstOrNull;
    Future<void> drop() async {
      for (final t in display.getTracks()) {
        await t.stop();
      }
      await display.dispose();
      await _screenService(false);
    }

    if (track == null) return drop();
    try {
      // The server refuses when screen sharing is off in the org.
      await _socket.request('call:screen', {'callId': callId, 'active': true});
    } catch (e) {
      await drop();
      rethrow;
    }
    if (state.callId != callId) return drop();
    await vt.sender.replaceTrack(track);
    _screen = display;
    track.onEnded = () {
      if (_screen == display) unawaited(_stopP2pShare());
    };
    state = state.copyWith(sharing: true, screenSharerId: _me);
  }

  Future<void> _stopP2pShare() async {
    final callId = state.callId;
    final vt = await _videoTransceiver();
    final camera = local?.getVideoTracks().firstOrNull;
    try {
      await vt?.sender.replaceTrack(camera);
    } catch (_) {}
    final s = _screen;
    _screen = null;
    for (final t in s?.getTracks() ?? <MediaStreamTrack>[]) {
      await t.stop();
    }
    await s?.dispose();
    state = state.copyWith(sharing: false, screenSharerId: null);
    if (callId != null) _socketOrNull?.emit('call:screen', {'callId': callId, 'active': false});
    if (state.status != CallStatus.idle) await _screenService(false);
  }

  Future<void> _flushRemote() async {
    for (final c in _pendingRemote) {
      await _pc?.addCandidate(c);
    }
    _pendingRemote.clear();
  }

  // -------------------------------------------------------------- SFU ----

  static lk.VideoTrack? _video(lk.Participant p, lk.TrackSource source) {
    final pub = p.getTrackPublicationBySource(source);
    final t = pub?.track;
    return t is lk.VideoTrack && pub != null && !pub.muted ? t : null;
  }

  void _syncRoom() {
    final r = _room;
    final lp = r?.localParticipant;
    if (r == null || lp == null) return;
    final all = <lk.Participant>[lp, ...r.remoteParticipants.values];
    final tiles = [
      for (final p in all)
        CallTile(
          userId: p.identity,
          isLocal: p == lp,
          micOn: p.isMicrophoneEnabled(),
          camTrack: _video(p, lk.TrackSource.camera),
          screenTrack: _video(p, lk.TrackSource.screenShareVideo),
          speaking: p.isSpeaking,
        ),
    ];
    final sharingNow = lp.isScreenShareEnabled();
    // A moderator stopped my share: drop the mediaProjection service type.
    if (_sfuSharing && !sharingNow) unawaited(_screenService(false));
    _sfuSharing = sharingNow;
    final speakers = r.activeSpeakers.where((p) => p != lp);
    state = state.copyWith(
      tiles: tiles,
      muted: !lp.isMicrophoneEnabled(),
      cameraOff: !lp.isCameraEnabled(),
      sharing: sharingNow,
      screenSharerId: tiles.where((x) => x.screenTrack != null).firstOrNull?.userId,
      activeSpeakerId: speakers.firstOrNull?.identity ?? r.activeSpeakers.firstOrNull?.identity,
    );
  }

  void _onRoomChanged() {
    if (_room != null) _syncRoom();
  }

  void _markConnected() {
    if (state.status == CallStatus.active) return;
    final remotes = _room?.remoteParticipants.length ?? 0;
    if (state.isGroup || remotes > 0) {
      state = state.copyWith(status: CallStatus.active, startedAt: state.startedAt ?? DateTime.now());
    }
  }

  void _wireRoom(lk.Room r) {
    final l = r.createListener();
    _roomListener = l;
    l
      ..on<lk.ParticipantConnectedEvent>((_) {
        if (_room != r) return;
        _markConnected();
        _syncRoom();
      })
      ..on<lk.ParticipantDisconnectedEvent>((_) {
        if (_room != r) return;
        _syncRoom();
        // A 1:1 call ends when the other side leaves.
        if (!state.isGroup && r.remoteParticipants.isEmpty && state.status == CallStatus.active) hangup();
      })
      ..on<lk.RoomDisconnectedEvent>((e) {
        if (_room == r) unawaited(_cleanup(endReasonFor(e.reason)));
      });
    // Room is a ChangeNotifier that fires on every room event (tracks, mutes, speakers...).
    r.addListener(_onRoomChanged);
  }

  Future<void> _connectSfu(CallJoinResponse info) async {
    final sfu = info.sfu;
    if (sfu == null) throw SocketAckException('Missing media server details', 'SFU_UNAVAILABLE');
    _pendingJoin = null;
    if (state.status != CallStatus.outgoing) state = state.copyWith(status: CallStatus.connecting);
    final r = lk.Room(roomOptions: const lk.RoomOptions(adaptiveStream: true, dynacast: true));
    _room = r;
    _wireRoom(r);
    await r.connect(sfu.url, sfu.token);
    if (_room != r) {
      await r.disconnect();
      return;
    }
    await _platformSession();
    final lp = r.localParticipant;
    try {
      await lp?.setMicrophoneEnabled(true);
    } catch (_) {
      // No microphone or permission denied: listen only, the user can retry with the mic button.
    }
    if (info.video) {
      try {
        await lp?.setCameraEnabled(true);
      } catch (_) {}
    }
    final speaker = info.video || state.isGroup;
    try {
      await lk.AudioManager.instance.setSpeakerOutputPreferred(speaker);
    } catch (_) {}
    state = state.copyWith(speaker: speaker);
    _syncRoom();
    _markConnected();
  }

  /// Continues after a call:start / call:join ack for the SFU path.
  Future<void> _enterSfu(CallJoinResponse info, bool consented) async {
    state = state.copyWith(
      mode: CallMode.sfu,
      callId: info.callId,
      conversationId: info.conversationId,
      video: info.video,
      recorded: info.recorded,
      recording: info.recorded,
    );
    if (needsPrejoin(recorded: info.recorded, consented: consented)) {
      // Show "This call is recorded" before publishing any media.
      _pendingJoin = info;
      state = state.copyWith(status: CallStatus.prejoin);
      return;
    }
    await _connectSfu(info);
  }

  // ---------------------------------------------------------- actions ----

  /// Starts a call in a conversation; the server picks P2P or SFU.
  /// [consented]: the user already saw the recording notice.
  Future<void> start(String conversationId, bool video, {bool consented = false}) async {
    if (state.status != CallStatus.idle) return;
    final info = _conversationInfo(conversationId);
    state = CallState(
      status: info.isGroup ? CallStatus.connecting : CallStatus.outgoing,
      conversationId: conversationId,
      peerUserId: info.peer,
      isGroup: info.isGroup,
      video: video,
      hostId: _me,
      speaker: video,
      active: state.active,
    );
    CallJoinResponse res;
    try {
      res = CallJoinResponse.fromJson(Map<String, dynamic>.from(await _socket.request('call:start', {'conversationId': conversationId, 'video': video}) as Map));
    } on SocketAckException catch (e) {
      switch (routeForStart(errorCode: e.code, isGroup: info.isGroup)) {
        case StartRoute.joinExisting:
          // Someone already started a call here: join it instead.
          var callId = existingCallIdFrom(e);
          if (callId == null) {
            await loadActive();
            callId = state.active[conversationId]?.callId;
          }
          await _cleanup(null, silent: true);
          if (callId != null) return join(callId, consented: consented, conversationId: conversationId);
          return _fail(e);
        case StartRoute.p2p:
          res = CallJoinResponse(callId: '', conversationId: conversationId, mode: 'p2p', video: video, recorded: false);
        default:
          return _fail(e);
      }
    } catch (e) {
      return _fail(e);
    }
    if (state.conversationId != conversationId) {
      // Hung up while waiting: stop the ring the server may have started for a 1:1 call.
      if (res.callId.isNotEmpty && !info.isGroup) _socketOrNull?.emit('call:end', {'callId': res.callId});
      return;
    }
    try {
      if (routeForStart(res: res, isGroup: info.isGroup) == StartRoute.sfu) {
        await _enterSfu(res, consented);
      } else {
        state = state.copyWith(mode: CallMode.p2p);
        await _startP2p(conversationId, video);
      }
    } catch (e) {
      final id = state.callId;
      if (id != null) _socketOrNull?.emit('call:end', {'callId': id});
      await _fail(e);
    }
  }

  /// Joins a running SFU call (Join banner, accepting an SFU ring, or a CallKit answer).
  /// [viaRest] uses `POST /api/calls/:id/join` (the app may have been cold-started by a push).
  Future<void> join(String callId, {bool consented = false, String? conversationId, bool viaRest = false}) async {
    final s = state;
    if (s.status != CallStatus.idle && !(s.status == CallStatus.incoming && s.callId == callId)) return;
    final known = s.active.values.where((a) => a.callId == callId).firstOrNull;
    final conv = conversationId ?? known?.conversationId ?? s.conversationId;
    final info = conv == null ? (isGroup: true, peer: null) : _conversationInfo(conv);
    state = s.copyWith(
      status: CallStatus.connecting,
      mode: CallMode.sfu,
      callId: callId,
      conversationId: conv,
      isGroup: info.isGroup || s.isGroup,
      peerUserId: info.peer ?? s.peerUserId,
      hostId: s.hostId ?? known?.startedBy,
    );
    try {
      final raw = viaRest || _socketOrNull?.connected != true
          ? await _api.post<dynamic>('/calls/$callId/join')
          : await _socket.request('call:join', {'callId': callId});
      final res = CallJoinResponse.fromJson(Map<String, dynamic>.from(raw as Map));
      if (state.callId != callId) return;
      final ci = _conversationInfo(res.conversationId);
      state = state.copyWith(isGroup: ci.isGroup || state.isGroup, peerUserId: ci.peer ?? state.peerUserId);
      await _enterSfu(res, consented);
    } catch (e) {
      await _fail(e);
    }
  }

  /// Accepts the pre-join recording notice and publishes media.
  Future<void> confirmJoin() async {
    final info = _pendingJoin;
    if (state.status != CallStatus.prejoin || info == null) return;
    try {
      final ringing = state.hostId == _me && !state.isGroup;
      state = state.copyWith(status: ringing ? CallStatus.outgoing : CallStatus.connecting);
      await _connectSfu(info);
    } catch (e) {
      await _fail(e);
    }
  }

  /// Accepts the ringing call. [sawNotice]: the incoming screen showed the recording notice
  /// (false when answered from the native CallKit UI: the pre-join notice is shown instead).
  Future<void> accept({bool sawNotice = true}) async {
    final callId = state.callId;
    if (callId == null || state.status != CallStatus.incoming) return;
    // Accepting is consent only if the incoming screen showed the recording notice;
    // otherwise a recorded join response still goes through the pre-join notice.
    if (state.isSfu) return join(callId, consented: sawNotice && state.recorded, conversationId: state.conversationId);
    await _acceptP2p();
  }

  void reject() {
    final id = state.callId;
    if (id != null) _socketOrNull?.emit('call:reject', {'callId': id});
    unawaited(_cleanup(null));
  }

  /// P2P and 1:1 SFU: ends the call. Group SFU: leaves it (the call ends when the room empties).
  void hangup() {
    final id = state.callId;
    if (id != null) _socketOrNull?.emit('call:end', {'callId': id});
    unawaited(_cleanup('ended'));
  }

  Future<void> toggleMic() async {
    final lp = _room?.localParticipant;
    if (lp != null) {
      await lp.setMicrophoneEnabled(!lp.isMicrophoneEnabled());
      _syncRoom();
      return;
    }
    final muted = !state.muted;
    for (final t in local?.getAudioTracks() ?? <MediaStreamTrack>[]) {
      t.enabled = !muted;
    }
    state = state.copyWith(muted: muted);
  }

  Future<void> toggleCam() async {
    final lp = _room?.localParticipant;
    if (lp != null) {
      await lp.setCameraEnabled(!lp.isCameraEnabled());
      _syncRoom();
      return;
    }
    final off = !state.cameraOff;
    for (final t in local?.getVideoTracks() ?? <MediaStreamTrack>[]) {
      t.enabled = !off;
    }
    state = state.copyWith(cameraOff: off);
  }

  Future<void> switchCamera() async {
    final lp = _room?.localParticipant;
    final track = lp != null
        ? lp.getTrackPublicationBySource(lk.TrackSource.camera)?.track?.mediaStreamTrack
        : local?.getVideoTracks().firstOrNull;
    if (track != null) await Helper.switchCamera(track);
  }

  Future<void> toggleSpeaker() async {
    final on = !state.speaker;
    final r = _room;
    if (r != null) {
      await lk.AudioManager.instance.setSpeakerOutputPreferred(on);
    } else {
      await Helper.setSpeakerphoneOn(on);
    }
    state = state.copyWith(speaker: on);
  }

  /// Starts or stops my screen share (Android; iOS sharing is phase 6).
  Future<void> toggleScreen() async {
    if (!CallPlatform.canShareScreen) return;
    final lp = _room?.localParticipant;
    if (lp != null) {
      if (lp.isScreenShareEnabled()) {
        try {
          await lp.setScreenShareEnabled(false);
        } finally {
          _syncRoom();
          await _screenService(false);
        }
        return;
      }
      if (!await CallPlatform.requestScreenCapture()) return;
      _sfuSharing = true;
      await _screenService(true);
      try {
        await lp.setScreenShareEnabled(true);
      } catch (_) {
        _sfuSharing = false;
        await _screenService(false);
        rethrow;
      } finally {
        _syncRoom();
      }
      return;
    }
    if (state.mode != CallMode.p2p || state.status != CallStatus.active) return;
    if (state.sharing) {
      await _stopP2pShare();
    } else {
      await _startP2pShare();
    }
  }

  Future<void> _moderate(String event, String rest, Map<String, dynamic> body) async {
    final callId = state.callId;
    if (callId == null) return;
    if (_socketOrNull?.connected == true) {
      await _socket.request(event, {'callId': callId, ...body});
    } else {
      await _api.post<dynamic>('/calls/$callId/$rest', body: body);
    }
  }

  /// Moderation (host, group admins, org owners/admins): kind is audio | video | screen.
  Future<void> muteParticipant(String userId, String kind) => _moderate('call:mute', 'mute', {'userId': userId, 'kind': kind});

  Future<void> removeParticipant(String userId) => _moderate('call:remove', 'remove', {'userId': userId});

  Future<void> endForAll() async {
    await _moderate('call:end-all', 'end-all', {});
    await _cleanup('ended');
  }

  /// SFU calls running in my conversations (Join banners).
  Future<void> loadActive() async {
    try {
      final list = await _api.get<List<dynamic>>('/calls/active');
      final active = <String, ActiveCall>{};
      for (final j in list) {
        final c = ActiveCall.fromJson(Map<String, dynamic>.from(j as Map));
        active[c.conversationId] = c;
      }
      state = state.copyWith(active: active);
    } catch (_) {
      // Older server or offline: no banner.
    }
  }

  // ----------------------------------------------------------- events ----

  Future<void> _onEvent((String, Map<String, dynamic>) e) async {
    final (event, d) = e;
    final callId = d['callId']?.toString();
    switch (event) {
      case 'call:incoming':
        final s = state;
        if (s.callId == callId) return; // already joined (banner or CallKit)
        if (s.status != CallStatus.idle) {
          // Already busy on this device: decline politely.
          _socketOrNull?.emit('call:reject', {'callId': callId});
          return;
        }
        final mode = d['mode']?.toString() == 'sfu' ? CallMode.sfu : CallMode.p2p;
        final convId = d['conversationId'].toString();
        final info = _conversationInfo(convId);
        final from = d['fromUserId']?.toString();
        _remoteOffer = mode == CallMode.p2p ? d['sdp']?.toString() : null;
        _pendingRemote.clear();
        state = CallState(
          status: CallStatus.incoming,
          mode: mode,
          callId: callId,
          conversationId: convId,
          peerUserId: info.isGroup ? null : from,
          isGroup: info.isGroup,
          hostId: from,
          video: d['video'] == true,
          recorded: d['recorded'] == true,
          recording: d['recorded'] == true,
          active: s.active,
        );
      case 'call:answered':
        if (callId != state.callId || _pc == null) return;
        state = state.copyWith(status: CallStatus.connecting, startedAt: DateTime.now());
        await _pc!.setRemoteDescription(RTCSessionDescription(d['sdp'].toString(), 'answer'));
        await _flushRemote();
      case 'call:ice':
        if (callId != state.callId) return;
        final c = Map<String, dynamic>.from(d['candidate'] as Map);
        final cand = RTCIceCandidate(c['candidate']?.toString(), c['sdpMid']?.toString(), (c['sdpMLineIndex'] as num?)?.toInt());
        if (_pc != null && await _pc!.getRemoteDescription() != null) {
          await _pc!.addCandidate(cand);
        } else {
          _pendingRemote.add(cand);
        }
      case 'call:ended':
        final convId = d['conversationId']?.toString();
        final active = {...state.active}..removeWhere((cid, a) => a.callId == callId || cid == convId);
        if (active.length != state.active.length) state = state.copyWith(active: active);
        if (callId != state.callId) return;
        await _cleanup(d['reason']?.toString() ?? 'ended');
      case 'call:started':
        final convId = d['conversationId'].toString();
        state = state.copyWith(active: {
          ...state.active,
          convId: ActiveCall(
            callId: callId ?? '',
            conversationId: convId,
            startedBy: d['startedBy']?.toString() ?? '',
            video: d['video'] == true,
            recorded: d['recorded'] == true,
            participantIds: state.active[convId]?.participantIds ?? const [],
          ),
        });
      case 'call:participants':
        final convId = d['conversationId'].toString();
        final ids = ((d['participantIds'] as List?) ?? const []).map((x) => x.toString()).toList();
        final prev = state.active[convId];
        state = state.copyWith(
          active: {
            ...state.active,
            convId: prev == null
                ? ActiveCall(callId: callId ?? '', conversationId: convId, participantIds: ids)
                : prev.copyWith(callId: callId, participantIds: ids),
          },
          participantIds: state.callId == callId ? ids : null,
        );
      case 'call:recording':
        final on = d['active'] == true;
        if (callId == state.callId) {
          state = state.copyWith(recording: on, recorded: state.recorded || on);
          if (state.status != CallStatus.idle && state.status != CallStatus.incoming && state.status != CallStatus.prejoin) {
            unawaited(_platformSession());
          }
        }
        final entry = state.active.values.where((a) => a.callId == callId).firstOrNull;
        if (entry != null && on) state = state.copyWith(active: {...state.active, entry.conversationId: entry.copyWith(recorded: true)});
      case 'call:screen':
        final userId = d['userId']?.toString();
        final on = d['active'] == true;
        final entry = state.active.values.where((a) => a.callId == callId).firstOrNull;
        if (entry != null) {
          final sharer = on ? userId : (entry.screenSharerId == userId ? null : entry.screenSharerId);
          state = state.copyWith(active: {...state.active, entry.conversationId: entry.copyWith(screenSharerId: sharer)});
        }
        if (callId != state.callId) return;
        if (state.isSfu) {
          _syncRoom();
          return;
        }
        if (userId == _me) return;
        state = state.copyWith(screenSharerId: on ? userId : (state.screenSharerId == userId ? null : state.screenSharerId));
        unawaited(_attachRemote());
    }
  }

  /// The user accepted a call from the native (CallKit) UI after a push woke the app.
  /// [data] is the push payload: `type` 'call' (P2P) or 'sfu-call', `callId`, `conversationId`, ...
  Future<void> acceptFromPush(Map<String, dynamic> data) async {
    final callId = data['callId']?.toString();
    if (callId == null) return;
    if (state.status == CallStatus.incoming && state.callId == callId) {
      await accept(sawNotice: false);
      return;
    }
    if (state.callId == callId) return; // already in it
    final sfu = data['mode']?.toString() == 'sfu' || data['type']?.toString() == 'sfu-call';
    // Wait for the socket (the app may have just started). SFU joins go over REST anyway.
    for (var i = 0; i < (sfu ? 10 : 20) && _socketOrNull?.connected != true; i++) {
      await Future<void>.delayed(const Duration(milliseconds: 500));
    }
    if (state.status == CallStatus.incoming && state.callId == callId) {
      await accept(sawNotice: false);
      return;
    }
    if (state.status != CallStatus.idle) return;
    if (sfu) {
      final convId = data['conversationId']?.toString();
      final info = _conversationInfo(convId);
      final caller = data['callerId']?.toString();
      state = CallState(
        status: CallStatus.incoming,
        mode: CallMode.sfu,
        callId: callId,
        conversationId: convId,
        isGroup: info.isGroup,
        peerUserId: info.isGroup ? null : (info.peer ?? caller),
        hostId: caller,
        video: data['video']?.toString() == '1',
        recorded: data['recorded']?.toString() == '1',
        recording: data['recorded']?.toString() == '1',
        active: state.active,
      );
      // CallKit could not show the recording notice: a recorded call goes through the pre-join notice.
      await join(callId, consented: false, conversationId: convId, viaRest: true);
      return;
    }
    final p = await _api.get<Map<String, dynamic>>('/calls/pending');
    if (p['callId'] != callId) {
      ended.add(const CallEnd('timeout'));
      return;
    }
    _remoteOffer = p['sdp']?.toString();
    state = CallState(
      status: CallStatus.incoming,
      mode: CallMode.p2p,
      callId: callId,
      conversationId: p['conversationId'].toString(),
      peerUserId: p['fromUserId'].toString(),
      hostId: p['fromUserId'].toString(),
      video: p['video'] == true,
      active: state.active,
    );
    await accept(sawNotice: false);
  }

  Future<void> _fail(Object e) {
    final code = e is SocketAckException ? e.code : (e is ApiException ? e.code : null);
    return _cleanup(code == 'BUSY' ? 'busy' : 'error', error: e);
  }

  Future<void> _cleanup(String? reason, {Object? error, bool silent = false}) async {
    final hadCall = state.status != CallStatus.idle;
    // SFU
    final r = _room;
    _room = null;
    _pendingJoin = null;
    _sfuSharing = false;
    if (r != null) {
      r.removeListener(_onRoomChanged);
      unawaited(_roomListener?.dispose());
      _roomListener = null;
    }
    state = CallState(active: state.active);
    // P2P
    for (final t in [...?local?.getTracks(), ...?_screen?.getTracks()]) {
      await t.stop();
    }
    await local?.dispose();
    await _screen?.dispose();
    local = null;
    _screen = null;
    remote = null;
    _remoteVideoTrack = null;
    if (_renderersReady) {
      localRenderer.srcObject = null;
      remoteRenderer.srcObject = null;
    }
    await _pc?.close();
    _pc = null;
    _remoteOffer = null;
    _pendingLocal.clear();
    _pendingRemote.clear();
    if (r != null) {
      try {
        await r.disconnect();
        await r.dispose();
      } catch (_) {}
    }
    await CallPlatform.stop();
    if (hadCall && !silent) ended.add(CallEnd(reason ?? 'ended', error));
  }
}

final callProvider = NotifierProvider<CallController, CallState>(CallController.new);
