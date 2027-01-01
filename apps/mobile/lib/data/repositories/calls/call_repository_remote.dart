import 'dart:async';

import 'package:dio/dio.dart';
import 'package:mobile/data/repositories/calls/call_json.dart';
import 'package:mobile/data/repositories/calls/call_repository.dart';
import 'package:mobile/data/services/call_device.dart';
import 'package:mobile/data/services/call_media.dart';
import 'package:mobile/data/services/live_connection.dart';
import 'package:mobile/data/services/system_calls.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/shared/errors/api_error.dart';
import 'package:sdk_api/sdk_api.dart' as api;

/// How to get into a call (`CallConnection` of the contract).
typedef _Access = ({
  String callId,
  CallRoute route,
  bool video,
  bool recorded,
  String? url,
  String? token,
});

/// [CallRepository] against the API, the live connection and the media.
///
/// Nothing of it is written down: no offer, no candidate, no token and no
/// password of the relay.
class CallRepositoryRemote implements CallRepository {
  /// One per person and organization.
  CallRepositoryRemote({
    required this.userId,
    required this._calls,
    required this._settings,
    required this._live,
    required this._media,
    required this._device,
    required this._system,
    this.interruptionTime = const Duration(seconds: 15),
  });

  /// Who is signed in.
  final String userId;

  /// How long a direct call waits for its connection to come back.
  final Duration interruptionTime;

  final api.CallsApi _calls;
  final api.OrganizationSettingsApi _settings;
  final LiveConnection _live;
  final CallMedia _media;
  final CallDevice _device;
  final SystemCalls _system;

  final _changes = StreamController<CallSnapshot>.broadcast(sync: true);
  final _notices = StreamController<CallNotice>.broadcast(sync: true);
  final _subscriptions = <StreamSubscription<Object?>>[];
  final _mediaSubscriptions = <StreamSubscription<Object?>>[];
  CallSnapshot _current = const CallSnapshot();
  bool _inFront = true;
  bool _disposed = false;

  /// A new one for every call, so that a late answer of an old one is dropped.
  int _generation = 0;
  DirectPeer? _peer;
  MediaRoom? _room;
  _Access? _access;

  /// The people of the call as the API names them.
  final _people = <String, Person>{};

  /// The offer of a direct call that rings here.
  String? _offer;

  /// The other side's ways, until the connection can take them.
  final _remote = <Candidate>[];
  bool _hasRemoteDescription = false;

  /// The own ways, until the API knows this connection as one of the call.
  final _local = <Candidate>[];
  bool _sendsCandidates = false;
  bool _peerSharing = false;
  bool _rejoined = false;

  /// What goes on when the room opens: what the person chose, never more.
  bool _opensMicrophone = true;
  bool _opensCamera = false;
  Timer? _interrupted;
  Future<void>? _loading;

  @override
  CallSnapshot get current => _current;

  @override
  Stream<CallSnapshot> get changes => _changes.stream;

  @override
  Stream<CallNotice> get notices => _notices.stream;

  CallSession? get _session => _current.session;

  void _emit({
    CallSession? session,
    bool noSession = false,
    Map<String, Call>? running,
    CallSettings? settings,
  }) {
    if (_disposed) return;
    final before = _current.session;
    _current = CallSnapshot(
      session: noSession ? null : session ?? _current.session,
      running: running ?? _current.running,
      settings: settings ?? _current.settings,
    );
    _changes.add(_current);
    _follow(before, _current.session);
  }

  /// The sounds, the screen and the background service follow the call.
  void _follow(CallSession? before, CallSession? after) {
    final tone = switch (after?.phase) {
      CallPhase.ringingIn => RingTone.incoming,
      CallPhase.ringingOut => RingTone.outgoing,
      _ => null,
    };
    unawaited(_device.ring(_inFront ? tone : null));
    bool runs(CallSession? s) =>
        s != null &&
        s.phase != CallPhase.ringingIn &&
        s.phase != CallPhase.notice;
    if (!runs(after)) {
      if (runs(before)) unawaited(_device.callOver());
      return;
    }
    final now = after!;
    // The sensor at the ear only when the ear is what the call is heard with.
    bool atEar(CallSession s) => !s.video && !s.isSpeakerOn && !s.isSharing;
    if (runs(before) &&
        before!.video == now.video &&
        before.isSharing == now.isSharing &&
        before.isRecorded == now.isRecorded &&
        atEar(before) == atEar(now)) {
      return;
    }
    unawaited(
      _device.inCall(
        video: now.video,
        sharing: now.isSharing,
        recorded: now.isRecorded,
        atEar: atEar(now),
      ),
    );
  }

  void _notice(CallNotice notice) {
    if (!_disposed) _notices.add(notice);
  }

  @override
  void setInFront({required bool value}) {
    _inFront = value;
    unawaited(
      _device.ring(
        value && _session?.phase == CallPhase.ringingIn
            ? RingTone.incoming
            : null,
      ),
    );
  }

  @override
  Future<void> start() async {
    _subscriptions
      ..add(_live.events.listen(_onEvent))
      ..add(_live.connected.listen(_onConnected));
    await refresh();
  }

  @override
  Future<void> refresh() =>
      _loading ??= _load().whenComplete(() => _loading = null);

  Future<void> _load() async {
    unawaited(_loadSettings());
    final all = <Call>[];
    try {
      String? cursor;
      do {
        final page = (await _calls.listCalls(limit: 100, cursor: cursor)).data!;
        cursor = page.nextCursor;
        all.addAll(page.items.map((c) => callOf(c.toJson())));
      } while (cursor != null);
    } on ApiError {
      return;
    }
    _emit(running: {for (final call in all) call.conversationId: call});
    final session = _session;
    if (session == null) {
      final ringing = all.where((c) => c.isRingingForMe).firstOrNull;
      if (ringing != null) _ringing(ringing);
    } else if (session.callId case final id?
        when session.phase == CallPhase.ringingIn &&
            !all.any((c) => c.id == id)) {
      await _over(CallEndReason.noAnswer);
    }
  }

  Future<void> _loadSettings() async {
    try {
      final s = (await _settings.getOrganizationSettings()).data!;
      _emit(
        settings: CallSettings(
          callsEnabled: s.callsEnabled,
          videoEnabled: s.videoEnabled,
          groupCallsEnabled: s.groupCallsEnabled,
          screenSharingEnabled: s.screenSharingEnabled,
        ),
      );
    } on ApiError {
      // The API refuses what is switched off.
    }
  }

  void _onConnected(bool connected) {
    if (connected) {
      unawaited(refresh());
      return;
    }
    // A direct call belongs to this connection: without it the API ended it.
    final session = _session;
    if (session != null &&
        session.route == CallRoute.direct &&
        session.phase != CallPhase.ringingIn &&
        _peer != null) {
      unawaited(_over(CallEndReason.failed));
    }
  }

  Map<String, dynamic>? _object(Object? value) =>
      value is Map ? value.cast<String, dynamic>() : null;

  void _onEvent(LiveEvent event) {
    final data = event.data;
    final callId = '${data['callId']}';
    final isOwn = _session?.callId == callId;
    switch (event.type) {
      case 'CALL_RINGING':
        final call = callOf(_object(data['call'])!);
        _remember(call);
        // Somebody who is in a call isn't rung.
        if (_session == null) _ringing(call);
      case 'CALL_STARTED':
        _remember(callOf(_object(data['call'])!));
      case 'CALL_ANSWERED':
        if (isOwn) unawaited(_answered('${data['answer']}'));
      case 'ICE_CANDIDATE_ADDED':
        if (!isOwn) return;
        final c = _object(data['candidate'])!;
        _addRemote((
          candidate: '${c['candidate']}',
          sdpMid: c['sdpMid'] as String?,
          sdpMLineIndex: (c['sdpMLineIndex'] as num?)?.toInt(),
        ));
      case 'CALL_PARTICIPANTS_CHANGED':
        final people = [
          for (final p in data['participants'] as List? ?? const <Object>[])
            personOf(_object(p)!),
        ];
        final conversationId = '${data['conversationId']}';
        final call = _current.running[conversationId];
        if (call != null) {
          _remember(call.copyWith(participants: people));
        }
        if (isOwn) {
          for (final person in people) {
            _people[person.userId] = person;
          }
          _syncRoom();
        }
      case 'SCREEN_SHARING_CHANGED':
        if (!isOwn || '${data['userId']}' == userId) return;
        if (_session?.route != CallRoute.direct) return;
        _peerSharing = data['active'] == true;
        _syncPeer();
      case 'CALL_RECORDING_CHANGED':
        final active = data['active'] == true;
        final running = _current.running.values
            .where((c) => c.id == callId)
            .firstOrNull;
        if (running != null && active) {
          _remember(running.copyWith(recorded: true));
        }
        // Once recorded, it stays marked: part of it is kept.
        if (isOwn && active) {
          _emit(session: _session!.copyWith(isRecorded: true));
        }
      case 'CALL_ENDED':
        final reason = endReasonOf(data['reason']);
        unawaited(_system.end(callId));
        _emit(
          running: {
            for (final entry in _current.running.entries)
              if (entry.value.id != callId) entry.key: entry.value,
          },
        );
        if (isOwn) unawaited(_over(reason));
        // A group call may go on without this person.
        unawaited(refresh());
      case 'ORGANIZATION_SETTINGS_CHANGED':
        unawaited(_loadSettings());
    }
  }

  void _remember(Call call) =>
      _emit(running: {..._current.running, call.conversationId: call});

  void _ringing(Call call) {
    _reset();
    _opensCamera = call.video;
    _offer = call.offer;
    _people[call.startedBy.userId] = call.startedBy;
    final isGroup = call.conversationName != null;
    final title = call.conversationName ?? call.startedBy.name;
    _emit(
      session: CallSession(
        phase: CallPhase.ringingIn,
        callId: call.id,
        conversationId: call.conversationId,
        title: title,
        pictureFileId: isGroup ? null : call.startedBy.pictureFileId,
        isGroup: isGroup,
        route: call.route,
        video: call.video,
        isRecorded: call.recorded,
        startedBy: call.startedBy.userId,
      ),
    );
    if (!_inFront) {
      unawaited(
        _system.ring(
          callId: call.id,
          name: title,
          video: call.video,
          recorded: call.recorded,
        ),
      );
    }
  }

  /// The microphone, and with video the camera; false when the person says no.
  Future<bool> _permissions({required bool video}) async {
    if (!await _device.askMicrophone()) {
      _notice(CallPermissionMissing(isCamera: false));
      return false;
    }
    if (video && !await _device.askCamera()) {
      _notice(CallPermissionMissing(isCamera: true));
      return false;
    }
    return true;
  }

  ApiError _refusal(Map<String, dynamic> problem, String operation) {
    final request = RequestOptions(path: operation);
    return ApiError.from(
      DioException(
        requestOptions: request,
        response: Response<Object>(
          requestOptions: request,
          statusCode: (problem['status'] as num?)?.toInt() ?? 500,
          data: problem,
        ),
      ),
    );
  }

  /// Sends over the live connection; throws when it says no, or nothing.
  Future<Map<String, dynamic>> _send(
    String type,
    Map<String, dynamic> data,
  ) async {
    // Answering may have started the app: the connection is still on its way.
    if (!_live.isConnected) {
      await _live.connected
          .firstWhere((connected) => connected)
          .timeout(const Duration(seconds: 10), onTimeout: () => false);
    }
    final reply = await _live.send(type, data);
    if (reply == null) {
      throw ApiError.from(
        DioException(requestOptions: RequestOptions(path: type)),
      );
    }
    if (reply['ok'] != true) {
      throw _refusal(_object(reply['problem']) ?? {}, type);
    }
    return reply;
  }

  static _Access _accessOf(Map<String, dynamic> json) {
    final server = json['mediaServer'] is Map
        ? (json['mediaServer'] as Map).cast<String, dynamic>()
        : null;
    return (
      callId: '${json['callId']}',
      route: routeOf(json['route']),
      video: json['video'] == true,
      recorded: json['recorded'] == true,
      url: server?['url'] as String?,
      token: server?['token'] as String?,
    );
  }

  static Map<String, dynamic> _json(api.CallConnection connection) => {
    'callId': connection.callId,
    'conversationId': connection.conversationId,
    'route': connection.route.value,
    'video': connection.video,
    'recorded': connection.recorded,
    if (connection.mediaServer case final server?)
      'mediaServer': {'url': server.url, 'token': server.token},
  };

  @override
  Future<void> call(Conversation conversation, {required bool video}) async {
    if (_session != null) return;
    _reset();
    _opensCamera = video;
    final generation = _generation;
    final isGroup = conversation.type != ConversationType.direct;
    if (conversation.otherMember case final other?) {
      _people[other.userId] = other;
    }
    _emit(
      session: CallSession(
        phase: CallPhase.connecting,
        conversationId: conversation.id,
        title: conversation.title,
        pictureFileId: conversation.picture,
        isGroup: isGroup,
        video: video,
        startedBy: userId,
        isSpeakerOn: video,
      ),
    );
    if (!await _permissions(video: video)) return _drop(generation);
    try {
      final Map<String, dynamic> answer;
      if (_live.isConnected) {
        final reply = await _live.send('CALL_START', {
          'conversationId': conversation.id,
          'video': video,
        });
        if (reply == null) {
          throw ApiError.from(DioException(requestOptions: RequestOptions()));
        }
        if (reply['ok'] != true) {
          final problem = _object(reply['problem']) ?? {};
          if (problem['code'] == 'CALL_IN_PROGRESS' &&
              problem['callId'] != null) {
            return await _joinInstead(generation, '${problem['callId']}');
          }
          throw _refusal(problem, 'CALL_START');
        }
        answer = _object(reply['connection'])!;
      } else {
        answer = _json(
          (await _calls.startCall(
            newCall: api.NewCall(conversationId: conversation.id, video: video),
          )).data!,
        );
      }
      final access = _accessOf(answer);
      if (generation != _generation) {
        // Hung up while the API answered: it mustn't ring on.
        unawaited(_live.send('CALL_HANG_UP', {'callId': access.callId}));
        return;
      }
      await _enter(access, starting: true);
    } on ApiError catch (error) {
      // Over HTTP the call that is in the way comes in the problem.
      final body = error.response?.data;
      if (error.rawCode == 'CALL_IN_PROGRESS' &&
          body is Map &&
          body['callId'] != null) {
        return await _joinInstead(generation, '${body['callId']}');
      }
      await _failed(generation, error);
    } on Exception catch (error) {
      await _failed(generation, error);
    }
  }

  Future<void> _joinInstead(int generation, String callId) async {
    if (generation != _generation) return;
    _reset();
    _emit(noSession: true);
    await refresh();
    await join(callId);
  }

  @override
  Future<void> join(String callId) async {
    final session = _session;
    if (session != null && session.callId != callId) return;
    if (session != null && session.phase != CallPhase.ringingIn) return;
    var call = _current.running.values.where((c) => c.id == callId).firstOrNull;
    if (call == null && session == null) {
      try {
        call = callOf((await _calls.getCall(callId: callId)).data!.toJson());
      } on ApiError catch (error) {
        _notice(CallProblem(error));
        return;
      }
    }
    if (session == null) {
      _reset();
      for (final person in [call!.startedBy, ...call.participants]) {
        _people[person.userId] = person;
      }
      // Joining a recorded call sends nothing before the person knows it.
      _emit(
        session: CallSession(
          phase: call.recorded ? CallPhase.notice : CallPhase.connecting,
          callId: call.id,
          conversationId: call.conversationId,
          title: call.conversationName ?? call.startedBy.name,
          isGroup: call.conversationName != null,
          route: CallRoute.mediaServer,
          video: call.video,
          isRecorded: call.recorded,
          startedBy: call.startedBy.userId,
          isSpeakerOn: call.video || call.conversationName != null,
        ),
      );
      if (call.recorded) return;
    }
    await _joinRoom();
  }

  Future<void> _joinRoom() async {
    final generation = _generation;
    final session = _session!;
    _emit(
      session: session.copyWith(
        phase: CallPhase.connecting,
        isSpeakerOn: session.video || session.isGroup,
      ),
    );
    if (!await _permissions(video: _opensCamera)) return _drop(generation);
    try {
      final access = _accessOf(
        _json((await _calls.joinCall(callId: session.callId!)).data!),
      );
      if (generation != _generation) return;
      // What was said before the person answered already counts as told.
      await _enter(access, starting: false, isTold: session.isRecorded);
    } on ApiError catch (error) {
      await _failed(generation, error);
    } on Exception catch (error) {
      await _failed(generation, error);
    }
  }

  /// Goes on with what the API answered.
  Future<void> _enter(
    _Access access, {
    required bool starting,
    bool isTold = false,
  }) async {
    final session = _session!.copyWith(
      callId: access.callId,
      route: access.route,
      video: access.video,
      isRecorded: _session!.isRecorded || access.recorded,
    );
    _emit(session: session);
    if (access.route == CallRoute.direct) return _offerCall(access);
    _access = access;
    if (access.recorded && !isTold) {
      _emit(session: session.copyWith(phase: CallPhase.notice));
      return;
    }
    await _connect(access, starting: starting);
  }

  @override
  Future<void> confirmRecording() async {
    final session = _session;
    if (session?.phase != CallPhase.notice) return;
    final access = _access;
    // Joining: nothing was asked of the API yet.
    if (access == null) return _joinRoom();
    final generation = _generation;
    _emit(session: session!.copyWith(phase: CallPhase.connecting));
    if (!await _permissions(video: _opensCamera)) return _drop(generation);
    try {
      await _connect(access, starting: session.startedBy == userId);
    } on Exception catch (error) {
      await _failed(generation, error);
    }
  }

  Future<void> _connect(_Access access, {required bool starting}) async {
    final generation = _generation;
    final url = access.url;
    final token = access.token;
    if (url == null || token == null) {
      throw _refusal({'status': 503, 'code': 'MEDIA_SERVER_UNAVAILABLE'}, '');
    }
    final room = _media.room();
    _room = room;
    _mediaSubscriptions.add(room.states.listen(_onRoom));
    await room.connect(url, token);
    if (generation != _generation) return;
    final session = _session!;
    final speaker = access.video || session.isGroup;
    // Without a microphone one still hears; the button tries again.
    try {
      if (_opensMicrophone) await room.setMicrophone(on: true);
      if (_opensCamera) await room.setCamera(on: true);
      await room.setSpeaker(on: speaker);
    } on Exception catch (error) {
      _notice(CallProblem(error));
    }
    if (generation != _generation) return;
    final alone = room.members.where((m) => !m.isSelf).isEmpty;
    _emit(
      session: _session!.copyWith(
        phase: starting && !session.isGroup && alone
            ? CallPhase.ringingOut
            : CallPhase.active,
        isSpeakerOn: speaker,
        canShare: _device.canShareScreen,
        connectedAt: starting && alone && !session.isGroup
            ? null
            : DateTime.now(),
      ),
    );
    _syncRoom();
  }

  void _syncRoom() {
    final room = _room;
    final session = _session;
    if (room == null || session == null) return;
    final members = room.members;
    if (members.isEmpty) return;
    final own = members.where((m) => m.isSelf).firstOrNull;
    final others = members.any((m) => !m.isSelf);
    final answered = session.phase == CallPhase.ringingOut && others;
    _emit(
      session: session.copyWith(
        phase: answered ? CallPhase.active : null,
        connectedAt: answered ? DateTime.now() : null,
        // Not in the room for a moment: what was chosen before still counts.
        isMuted: own == null ? null : !own.isMicrophoneOn,
        isCameraOn: own == null ? null : own.camera != null,
        isSharing: own?.screen != null,
        members: [
          for (final m in members)
            CallMember(
              person: _people[m.userId] ?? Person(userId: m.userId, name: ''),
              isSelf: m.isSelf,
              isMicrophoneOn: m.isMicrophoneOn,
              isSharing: m.screen != null,
              isSpeaking: m.isSpeaking,
              camera: m.camera,
              screen: m.screen,
            ),
        ],
      ),
    );
    // Somebody came whose name isn't known yet.
    if (members.any((m) => !m.isSelf && !_people.containsKey(m.userId))) {
      unawaited(_loadPeople());
    }
  }

  var _asking = false;

  Future<void> _loadPeople() async {
    final id = _session?.callId;
    if (id == null || _asking) return;
    _asking = true;
    try {
      final call = callOf((await _calls.getCall(callId: id)).data!.toJson());
      var added = false;
      for (final person in [call.startedBy, ...call.participants]) {
        added = added || !_people.containsKey(person.userId);
        _people[person.userId] = person;
      }
      if (added) _syncRoom();
    } on ApiError {
      // They stay without a name.
    } finally {
      _asking = false;
    }
  }

  void _onRoom(RoomState state) {
    final session = _session;
    if (session == null) return;
    switch (state) {
      case RoomState.changed:
        // The other one of two left for good.
        final gone =
            !session.isGroup &&
            session.phase == CallPhase.active &&
            session.members.any((m) => !m.isSelf) &&
            !(_room?.members.any((m) => !m.isSelf) ?? false);
        if (gone) {
          unawaited(hangUp());
        } else {
          _syncRoom();
        }
      case RoomState.reconnecting:
        _emit(session: session.copyWith(phase: CallPhase.reconnecting));
      case RoomState.reconnected:
        _rejoined = false;
        _emit(session: session.copyWith(phase: CallPhase.active));
        _syncRoom();
      case RoomState.removed:
        unawaited(_over(CallEndReason.removed));
      case RoomState.deleted:
        unawaited(_over(CallEndReason.ended));
      case RoomState.elsewhere:
        unawaited(_over(CallEndReason.answeredElsewhere));
      case RoomState.lost:
        unawaited(_rejoin());
    }
  }

  /// The room gave up: one try to get in again with a new token.
  Future<void> _rejoin() async {
    if (_rejoined) return _over(CallEndReason.failed);
    _rejoined = true;
    final generation = _generation;
    final session = _session!;
    // Who was muted stays muted, also when somebody else did it.
    _opensMicrophone = !session.isMuted;
    _opensCamera = session.isCameraOn;
    _emit(session: session.copyWith(phase: CallPhase.reconnecting));
    await _closeMedia();
    try {
      final access = _accessOf(
        _json((await _calls.joinCall(callId: _session!.callId!)).data!),
      );
      if (generation != _generation) return;
      _access = access;
      await _connect(access, starting: false);
    } on Exception {
      if (generation == _generation) await _over(CallEndReason.failed);
    }
  }

  Future<List<Relay>> _relays() async {
    try {
      final credentials = (await _calls.getRelayCredentials()).data!;
      return [
        for (final server in credentials.iceServers)
          (
            urls: server.urls,
            username: server.username,
            credential: server.credential,
          ),
      ];
    } on ApiError {
      // Many networks need no relay.
      return const [];
    }
  }

  Future<DirectPeer> _openPeer({required bool video}) async {
    final relays = await _relays();
    final peer = _media.peer();
    _peer = peer;
    _mediaSubscriptions
      ..add(peer.candidates.listen(_sendCandidate))
      ..add(peer.states.listen(_onPeer))
      ..add(peer.changes.listen((_) => _syncPeer()));
    await peer.open(video: video, relays: relays);
    return peer;
  }

  Future<void> _offerCall(_Access access) async {
    final generation = _generation;
    final peer = await _openPeer(video: access.video);
    if (generation != _generation) return;
    final offer = await peer.offer();
    await peer.setSpeaker(on: access.video);
    await _send('CALL_OFFER', {'callId': access.callId, 'offer': offer});
    if (generation != _generation) return;
    // The answer may have been faster than the acknowledgement.
    if (_session!.phase == CallPhase.connecting && !_hasRemoteDescription) {
      _emit(session: _session!.copyWith(phase: CallPhase.ringingOut));
    }
    _sendsCandidates = true;
    _flushLocal();
    _syncPeer();
  }

  Future<void> _answered(String answer) async {
    final peer = _peer;
    if (peer == null) return;
    final generation = _generation;
    _emit(session: _session!.copyWith(phase: CallPhase.connecting));
    try {
      await peer.accept(answer);
      if (generation != _generation) return;
      await _flushRemote();
    } on Exception catch (error) {
      await _failed(generation, error);
    }
  }

  @override
  Future<void> accept() async {
    final session = _session;
    if (session == null || session.phase != CallPhase.ringingIn) return;
    // The phone's own screen stops ringing.
    unawaited(_system.end(session.callId!));
    await _answer();
  }

  Future<void> _answer() async {
    final session = _session;
    if (session == null || session.phase != CallPhase.ringingIn) return;
    // The incoming screen said that it is recorded: answering is agreeing.
    if (session.route == CallRoute.mediaServer) return _joinRoom();
    final generation = _generation;
    final offer = _offer;
    _emit(
      session: session.copyWith(
        phase: CallPhase.connecting,
        isSpeakerOn: session.video,
      ),
    );
    if (offer == null) return _over(CallEndReason.failed);
    if (!await _permissions(video: session.video)) {
      await reject();
      return;
    }
    try {
      final peer = await _openPeer(video: session.video);
      if (generation != _generation) return;
      final answer = await peer.answer(offer);
      _hasRemoteDescription = true;
      await peer.setSpeaker(on: session.video);
      await _send('CALL_ANSWER', {'callId': session.callId, 'answer': answer});
      if (generation != _generation) return;
      _sendsCandidates = true;
      _flushLocal();
      await _flushRemote();
      _syncPeer();
    } on Exception catch (error) {
      await _failed(generation, error);
    }
  }

  void _sendCandidate(Candidate candidate) {
    if (!_sendsCandidates) {
      _local.add(candidate);
      return;
    }
    unawaited(
      _live.send('ICE_CANDIDATE_SEND', {
        'callId': _session?.callId,
        'candidate': {
          'candidate': candidate.candidate,
          'sdpMid': ?candidate.sdpMid,
          'sdpMLineIndex': ?candidate.sdpMLineIndex,
        },
      }),
    );
  }

  void _flushLocal() {
    final waiting = [..._local];
    _local.clear();
    waiting.forEach(_sendCandidate);
  }

  void _addRemote(Candidate candidate) {
    if (_hasRemoteDescription && _peer != null) {
      unawaited(_peer!.add(candidate).catchError((Object _) {}));
    } else {
      _remote.add(candidate);
    }
  }

  Future<void> _flushRemote() async {
    _hasRemoteDescription = true;
    final waiting = [..._remote];
    _remote.clear();
    for (final candidate in waiting) {
      await _peer?.add(candidate);
    }
  }

  void _onPeer(PeerState state) {
    final session = _session;
    if (session == null) return;
    switch (state) {
      case PeerState.connected:
        _interrupted?.cancel();
        _emit(
          session: session.copyWith(
            phase: CallPhase.active,
            connectedAt: session.connectedAt ?? DateTime.now(),
          ),
        );
        _syncPeer();
      case PeerState.interrupted:
        if (session.phase != CallPhase.active) return;
        _emit(session: session.copyWith(phase: CallPhase.reconnecting));
        _interrupted = Timer(interruptionTime, () => unawaited(_giveUp()));
      case PeerState.failed:
        unawaited(_giveUp());
    }
  }

  Future<void> _giveUp() async {
    final id = _session?.callId;
    if (id != null) unawaited(_live.send('CALL_HANG_UP', {'callId': id}));
    await _over(CallEndReason.failed);
  }

  void _syncPeer() {
    final peer = _peer;
    final session = _session;
    if (peer == null || session == null) return;
    final other = _people.values.where((p) => p.userId != userId).firstOrNull;
    final remote = session.video || _peerSharing ? peer.remote : null;
    _emit(
      session: session.copyWith(
        canShare: _device.canShareScreen && peer.canShare,
        isCameraOn:
            session.isCameraOn || (session.video && session.members.isEmpty),
        members: [
          CallMember(
            person: Person(userId: userId, name: ''),
            isSelf: true,
            isMicrophoneOn: !session.isMuted,
            isSharing: session.isSharing,
            camera: peer.camera,
          ),
          CallMember(
            person: other ?? Person(userId: '', name: session.title),
            isSharing: _peerSharing,
            camera: _peerSharing ? null : remote,
            screen: _peerSharing ? remote : null,
          ),
        ],
      ),
    );
  }

  /// Runs something of the running call; a problem is said, and the call stays.
  Future<void> _try(Future<void> Function() action) async {
    try {
      await action();
    } on Exception catch (error) {
      _notice(CallProblem(error));
    }
  }

  @override
  Future<void> toggleMicrophone() => _try(() async {
    final session = _session;
    if (session == null) return;
    final on = session.isMuted;
    if (_room case final room?) {
      await room.setMicrophone(on: on);
      _syncRoom();
    } else if (_peer case final peer?) {
      await peer.setMicrophone(on: on);
      _emit(session: session.copyWith(isMuted: !on));
      _syncPeer();
    }
  });

  @override
  Future<void> toggleCamera() => _try(() async {
    final session = _session;
    if (session == null) return;
    final on = !session.isCameraOn;
    if (on && !await _device.askCamera()) {
      _notice(CallPermissionMissing(isCamera: true));
      return;
    }
    if (_room case final room?) {
      await room.setCamera(on: on);
      // Somebody who switches the camera on in a voice call has a video call.
      if (on) _emit(session: _session!.copyWith(video: true));
      _syncRoom();
    } else if (_peer case final peer?) {
      await peer.setCamera(on: on);
      _emit(session: _session!.copyWith(isCameraOn: on));
      _syncPeer();
    }
  });

  @override
  Future<void> switchCamera() =>
      _try(() async => (_room?.switchCamera() ?? _peer?.switchCamera()));

  @override
  Future<void> toggleSpeaker() => _try(() async {
    final session = _session;
    if (session == null) return;
    final on = !session.isSpeakerOn;
    await (_room?.setSpeaker(on: on) ?? _peer?.setSpeaker(on: on));
    _emit(session: _session!.copyWith(isSpeakerOn: on));
  });

  @override
  Future<void> toggleScreen() => _try(() async {
    final session = _session;
    if (session == null || !session.canShare) return;
    final on = !session.isSharing;
    final generation = _generation;
    if (on) {
      if (!await _device.askScreenCapture()) return;
      // Android wants the service for it before the screen is captured.
      await _device.inCall(
        video: session.video,
        sharing: true,
        recorded: session.isRecorded,
        atEar: false,
      );
    }
    try {
      // The API refuses when sharing is switched off.
      if (session.callId case final id?) {
        await _send('SCREEN_SHARING_SEND', {'callId': id, 'active': on});
      }
      if (generation != _generation) return;
      await (_room?.setScreen(on: on) ?? _peer?.setScreen(on: on));
    } on Exception {
      await _device.inCall(
        video: session.video,
        sharing: false,
        recorded: session.isRecorded,
        atEar: false,
      );
      rethrow;
    }
    _emit(session: _session!.copyWith(isSharing: on));
    if (_room != null) {
      _syncRoom();
    } else {
      _syncPeer();
    }
  });

  @override
  Future<void> mute(String userId, CallSource source) => _try(() async {
    await _calls.muteParticipant(
      callId: _session!.callId!,
      callMute: api.CallMute(
        userId: userId,
        source_: switch (source) {
          CallSource.microphone => api.CallSource.MICROPHONE,
          CallSource.camera => api.CallSource.CAMERA,
          CallSource.screen => api.CallSource.SCREEN,
        },
      ),
    );
  });

  @override
  Future<void> remove(String userId) => _try(() async {
    await _calls.removeParticipant(callId: _session!.callId!, userId: userId);
  });

  @override
  Future<void> endForAll() => _try(() async {
    await _calls.endCall(callId: _session!.callId!);
    await _over(CallEndReason.ended);
  });

  @override
  Future<void> reject() async {
    final session = _session;
    if (session == null) return;
    final id = session.callId!;
    unawaited(_system.end(id));
    _reset();
    _emit(noSession: true);
    await _try(() => _sayNo(id));
  }

  Future<void> _sayNo(String callId) async {
    if (_live.isConnected) {
      await _send('CALL_REJECT', {'callId': callId});
    } else {
      await _calls.rejectCall(callId: callId);
    }
  }

  @override
  Future<void> rejectFromSystem(String callId) async {
    if (_session?.callId == callId) {
      // After the phone's screen answered, "decline" there means hanging up.
      return _session!.phase == CallPhase.ringingIn ? reject() : hangUp();
    }
    await _try(() => _sayNo(callId));
  }

  @override
  Future<void> answerFromSystem(String callId) async {
    if (_session?.callId != callId) {
      // The app was started by this: ask which call it is.
      await refresh();
    }
    final session = _session;
    if (session == null || session.callId != callId) {
      await _system.end(callId);
      _notice(CallOver(CallEndReason.noAnswer));
      return;
    }
    if (session.phase != CallPhase.ringingIn) return;
    // The phone's screen said that it is recorded, so answering it counts. It
    // stays: on iPhone it is the call until the call is over.
    await _answer();
  }

  @override
  Future<void> hangUp() async {
    final session = _session;
    if (session == null) return;
    if (session.phase == CallPhase.ringingIn) return reject();
    final id = session.callId;
    _reset(keepMedia: true);
    _emit(noSession: true);
    _notice(CallOver(CallEndReason.ended));
    if (id != null) {
      unawaited(_system.end(id));
      // Somebody who only read the notice isn't in the call.
      if (session.phase != CallPhase.notice || session.startedBy == userId) {
        unawaited(_live.send('CALL_HANG_UP', {'callId': id}));
      }
    }
    await _closeMedia();
  }

  /// The call is over from outside.
  Future<void> _over(CallEndReason reason) async {
    final session = _session;
    if (session == null) return;
    if (session.callId case final id?) unawaited(_system.end(id));
    _reset(keepMedia: true);
    _emit(noSession: true);
    _notice(CallOver(reason));
    await _closeMedia();
  }

  /// Gives the call up before it began, without a word to the API.
  Future<void> _drop(int generation) async {
    if (generation != _generation) return;
    final session = _session;
    final id = session?.callId;
    if (id != null && session!.startedBy == userId) {
      unawaited(_live.send('CALL_HANG_UP', {'callId': id}));
    }
    _reset(keepMedia: true);
    _emit(noSession: true);
    await _closeMedia();
  }

  Future<void> _failed(int generation, Object error) async {
    if (generation != _generation) return;
    _notice(CallProblem(error));
    final id = _session?.callId;
    if (id != null) unawaited(_live.send('CALL_HANG_UP', {'callId': id}));
    _reset(keepMedia: true);
    _emit(noSession: true);
    await _closeMedia();
  }

  /// Forgets what belongs to one call.
  void _reset({bool keepMedia = false}) {
    _generation++;
    _opensMicrophone = true;
    // Whoever joins a call that goes on switches the camera on themselves.
    _opensCamera = false;
    _interrupted?.cancel();
    _access = null;
    _offer = null;
    _remote.clear();
    _local.clear();
    _hasRemoteDescription = false;
    _sendsCandidates = false;
    _peerSharing = false;
    _rejoined = false;
    _people.clear();
    if (!keepMedia) unawaited(_closeMedia());
  }

  Future<void> _closeMedia() async {
    final peer = _peer;
    final room = _room;
    _peer = null;
    _room = null;
    for (final subscription in _mediaSubscriptions) {
      unawaited(subscription.cancel());
    }
    _mediaSubscriptions.clear();
    try {
      await peer?.close();
      await room?.leave();
    } on Exception {
      // It is gone either way.
    }
  }

  @override
  Future<void> dispose() async {
    final id = _session?.callId;
    if (id != null && _session!.phase != CallPhase.ringingIn) {
      unawaited(_live.send('CALL_HANG_UP', {'callId': id}));
    }
    _disposed = true;
    _reset(keepMedia: true);
    for (final subscription in _subscriptions) {
      unawaited(subscription.cancel());
    }
    unawaited(_device.ring(null));
    unawaited(_device.callOver());
    unawaited(_system.endAll());
    unawaited(_changes.close());
    unawaited(_notices.close());
    await _closeMedia();
  }
}
