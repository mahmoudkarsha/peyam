import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart';

import '../core/socket.dart';
import 'chat.dart';
import 'session.dart';

enum CallStatus { idle, outgoing, incoming, connecting, active }

class CallState {
  const CallState({
    this.status = CallStatus.idle,
    this.callId,
    this.conversationId,
    this.peerUserId,
    this.video = false,
    this.muted = false,
    this.cameraOff = false,
    this.speaker = false,
    this.startedAt,
    this.endedReason,
  });

  final CallStatus status;
  final String? callId;
  final String? conversationId;
  final String? peerUserId;
  final bool video;
  final bool muted;
  final bool cameraOff;
  final bool speaker;
  final DateTime? startedAt;
  final String? endedReason;

  CallState copyWith({
    CallStatus? status,
    String? callId,
    String? conversationId,
    String? peerUserId,
    bool? video,
    bool? muted,
    bool? cameraOff,
    bool? speaker,
    DateTime? startedAt,
  }) =>
      CallState(
        status: status ?? this.status,
        callId: callId ?? this.callId,
        conversationId: conversationId ?? this.conversationId,
        peerUserId: peerUserId ?? this.peerUserId,
        video: video ?? this.video,
        muted: muted ?? this.muted,
        cameraOff: cameraOff ?? this.cameraOff,
        speaker: speaker ?? this.speaker,
        startedAt: startedAt ?? this.startedAt,
      );
}

/// 1:1 WebRTC calls, same signaling as the web app (call:invite/answer/ice/end).
class CallController extends Notifier<CallState> {
  RTCPeerConnection? _pc;
  MediaStream? local;
  MediaStream? remote;
  final RTCVideoRenderer localRenderer = RTCVideoRenderer();
  final RTCVideoRenderer remoteRenderer = RTCVideoRenderer();
  bool _renderersReady = false;
  String? _remoteOffer;
  final List<RTCIceCandidate> _pendingLocal = [];
  final List<RTCIceCandidate> _pendingRemote = [];
  StreamSubscription<(String, Map<String, dynamic>)>? _sub;

  /// Called when a call ends (UI shows the reason, CallKit is dismissed).
  final ended = StreamController<String>.broadcast();

  @override
  CallState build() {
    final chat = ref.read(chatProvider.notifier);
    _sub = chat.callEvents.stream.listen(_onEvent);
    ref.onDispose(() {
      _sub?.cancel();
      unawaited(_cleanup(null));
    });
    return const CallState();
  }

  ChatSocket get _socket => ref.read(chatProvider.notifier).socket!;

  Future<void> _ensureRenderers() async {
    if (_renderersReady) return;
    await localRenderer.initialize();
    await remoteRenderer.initialize();
    _renderersReady = true;
  }

  Future<List<Map<String, dynamic>>> _iceServers() async {
    try {
      final api = ref.read(sessionProvider).api!;
      final res = await api.get<Map<String, dynamic>>('/calls/turn-credentials');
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
      if (event.streams.isNotEmpty) {
        remote = event.streams.first;
        remoteRenderer.srcObject = remote;
        state = state.copyWith();
      }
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

  /// Outgoing call from a direct conversation.
  Future<void> start(String conversationId, String peerUserId, bool video) async {
    if (state.status != CallStatus.idle) return;
    state = CallState(status: CallStatus.outgoing, conversationId: conversationId, peerUserId: peerUserId, video: video, speaker: video);
    try {
      await _ensureRenderers();
      local = await _media(video);
      localRenderer.srcObject = local;
      _pc = await _createPeer();
      for (final t in local!.getTracks()) {
        await _pc!.addTrack(t, local!);
      }
      final offer = await _pc!.createOffer();
      await _pc!.setLocalDescription(offer);
      await Helper.setSpeakerphoneOn(video);
      final res = await _socket.request('call:invite', {'conversationId': conversationId, 'video': video, 'sdp': offer.sdp});
      final callId = (res as Map)['callId'].toString();
      state = state.copyWith(callId: callId);
      for (final c in _pendingLocal) {
        _sendIce(callId, c);
      }
      _pendingLocal.clear();
    } on SocketAckException catch (e) {
      await _cleanup(e.code == 'BUSY' ? 'busy' : 'failed');
    } catch (_) {
      await _cleanup('failed');
    }
  }

  Future<void> accept() async {
    if (state.status != CallStatus.incoming || _remoteOffer == null) return;
    state = state.copyWith(status: CallStatus.connecting, speaker: state.video);
    try {
      await _ensureRenderers();
      local = await _media(state.video);
      localRenderer.srcObject = local;
      _pc = await _createPeer();
      for (final t in local!.getTracks()) {
        await _pc!.addTrack(t, local!);
      }
      await _pc!.setRemoteDescription(RTCSessionDescription(_remoteOffer, 'offer'));
      await _flushRemote();
      final answer = await _pc!.createAnswer();
      await _pc!.setLocalDescription(answer);
      await Helper.setSpeakerphoneOn(state.video);
      await _socket.request('call:answer', {'callId': state.callId, 'sdp': answer.sdp});
      state = state.copyWith(startedAt: DateTime.now());
    } catch (_) {
      if (state.callId != null) _socket.emit('call:end', {'callId': state.callId!});
      await _cleanup('failed');
    }
  }

  void reject() {
    if (state.callId != null) _socket.emit('call:reject', {'callId': state.callId!});
    unawaited(_cleanup(null));
  }

  void hangup() {
    if (state.callId != null) _socket.emit('call:end', {'callId': state.callId!});
    unawaited(_cleanup('ended'));
  }

  void toggleMute() {
    final muted = !state.muted;
    for (final t in local?.getAudioTracks() ?? <MediaStreamTrack>[]) {
      t.enabled = !muted;
    }
    state = state.copyWith(muted: muted);
  }

  void toggleCamera() {
    final off = !state.cameraOff;
    for (final t in local?.getVideoTracks() ?? <MediaStreamTrack>[]) {
      t.enabled = !off;
    }
    state = state.copyWith(cameraOff: off);
  }

  Future<void> switchCamera() async {
    final track = local?.getVideoTracks().firstOrNull;
    if (track != null) await Helper.switchCamera(track);
  }

  Future<void> toggleSpeaker() async {
    final on = !state.speaker;
    await Helper.setSpeakerphoneOn(on);
    state = state.copyWith(speaker: on);
  }

  Future<void> _onEvent((String, Map<String, dynamic>) e) async {
    final (event, d) = e;
    switch (event) {
      case 'call:incoming':
        if (state.status != CallStatus.idle) {
          _socket.emit('call:reject', {'callId': d['callId']});
          return;
        }
        _remoteOffer = d['sdp']?.toString();
        _pendingRemote.clear();
        state = CallState(
          status: CallStatus.incoming,
          callId: d['callId'].toString(),
          conversationId: d['conversationId'].toString(),
          peerUserId: d['fromUserId'].toString(),
          video: d['video'] == true,
        );
      case 'call:answered':
        if (d['callId'] != state.callId || _pc == null) return;
        state = state.copyWith(status: CallStatus.connecting, startedAt: DateTime.now());
        await _pc!.setRemoteDescription(RTCSessionDescription(d['sdp'].toString(), 'answer'));
        await _flushRemote();
      case 'call:ice':
        if (d['callId'] != state.callId) return;
        final c = Map<String, dynamic>.from(d['candidate'] as Map);
        final cand = RTCIceCandidate(c['candidate']?.toString(), c['sdpMid']?.toString(), (c['sdpMLineIndex'] as num?)?.toInt());
        if (_pc != null && await _pc!.getRemoteDescription() != null) {
          await _pc!.addCandidate(cand);
        } else {
          _pendingRemote.add(cand);
        }
      case 'call:ended':
        if (d['callId'] != state.callId) return;
        await _cleanup(d['reason']?.toString() ?? 'ended');
    }
  }

  Future<void> _flushRemote() async {
    for (final c in _pendingRemote) {
      await _pc?.addCandidate(c);
    }
    _pendingRemote.clear();
  }

  /// The user accepted a call from the native (CallKit) UI after a push woke the app:
  /// fetch the caller's offer from the server, then answer.
  Future<void> acceptFromPush(String callId) async {
    if (state.status == CallStatus.incoming && state.callId == callId) {
      await accept();
      return;
    }
    // Wait for the socket (the app may have just started).
    for (var i = 0; i < 20 && ref.read(chatProvider.notifier).socket?.connected != true; i++) {
      await Future<void>.delayed(const Duration(milliseconds: 500));
    }
    final api = ref.read(sessionProvider).api!;
    final p = await api.get<Map<String, dynamic>>('/calls/pending');
    if (p['callId'] != callId) {
      ended.add('timeout');
      return;
    }
    _remoteOffer = p['sdp']?.toString();
    state = CallState(
      status: CallStatus.incoming,
      callId: callId,
      conversationId: p['conversationId'].toString(),
      peerUserId: p['fromUserId'].toString(),
      video: p['video'] == true,
    );
    await accept();
  }

  Future<void> _cleanup(String? reason) async {
    final hadCall = state.status != CallStatus.idle;
    for (final t in local?.getTracks() ?? <MediaStreamTrack>[]) {
      await t.stop();
    }
    await local?.dispose();
    local = null;
    remote = null;
    if (_renderersReady) {
      localRenderer.srcObject = null;
      remoteRenderer.srcObject = null;
    }
    await _pc?.close();
    _pc = null;
    _remoteOffer = null;
    _pendingLocal.clear();
    _pendingRemote.clear();
    state = const CallState();
    if (hadCall) ended.add(reason ?? 'ended');
  }
}

final callProvider = NotifierProvider<CallController, CallState>(CallController.new);
