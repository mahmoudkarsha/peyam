import 'dart:async';

import 'package:dio/dio.dart';
import 'package:mobile/data/repositories/notifications/notification_repository.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/push_messaging.dart';
import 'package:mobile/data/services/push_registration.dart';
import 'package:mobile/data/services/system_calls.dart';
import 'package:mobile/domain/models/push.dart';
import 'package:mobile/shared/errors/api_error.dart';
import 'package:mobile/shared/settings/settings_store.dart';
import 'package:sdk_api/sdk_api.dart' show NotificationsApi;
import 'package:shared_preferences/shared_preferences.dart';

/// [NotificationRepository] with Firebase and the API.
class NotificationRepositoryRemote implements NotificationRepository {
  /// One per app.
  NotificationRepositoryRemote({
    required this._messaging,
    required this._registration,
    required this._api,
    required this._settings,
    required this._system,
    required Stream<SessionEvent> events,
  }) {
    _events = events.listen((event) {
      // The API sends nothing to a phone whose login is gone.
      if (event == SessionEvent.replaced && _current == PushStatus.on) {
        unawaited(_registerAgain());
      }
    });
  }

  final PushMessaging _messaging;
  final PushRegistration _registration;
  final NotificationsApi _api;
  final SharedPreferencesWithCache _settings;
  final SystemCalls _system;

  late final StreamSubscription<SessionEvent> _events;
  final _changes = StreamController<PushStatus>.broadcast(sync: true);
  StreamSubscription<String>? _tokens;
  PushStatus _current = PushStatus.unavailable;
  String? _userId;

  @override
  PushStatus get current => _current;

  @override
  Stream<PushStatus> get changes => _changes.stream;

  void _emit(PushStatus next) {
    _current = next;
    if (!_changes.isClosed) _changes.add(next);
  }

  static PushTarget? _target(PushData data) {
    final organizationId = data['organizationId'];
    final conversationId = data['conversationId'];
    return organizationId == null || conversationId == null
        ? null
        : (organizationId: organizationId, conversationId: conversationId);
  }

  @override
  Stream<PushTarget> get opened => _messaging.opened
      .map(_target)
      .where((target) => target != null)
      .cast<PushTarget>();

  @override
  Stream<String> get received =>
      _messaging.received.map((data) => data['type'] ?? '');

  @override
  Future<PushTarget?> startedBy() async {
    final data = await _messaging.startedBy();
    return data == null ? null : _target(data);
  }

  Future<bool> _serverHasPush() async {
    try {
      return (await _api.getPushSettings()).data!.phonePushEnabled;
    } on DioException catch (error) {
      // Without a connection it is tried: registering says more.
      return ApiError.from(error).hasNoAnswer;
    }
  }

  @override
  Future<void> start(String userId) async {
    _userId = userId;
    if (!await _messaging.isAvailable || !await _serverHasPush()) {
      return _emit(PushStatus.unavailable);
    }
    if (_userId != userId) return;
    if (_settings.getString(pushAgreedKey) != userId) {
      return _emit(
        _settings.getString(pushDeclinedKey) == userId
            ? PushStatus.off
            : PushStatus.ask,
      );
    }
    _follow();
    _emit(PushStatus.on);
    await _registerAgain();
  }

  Future<void> _registerAgain() async {
    try {
      await _registration.register();
    } on ApiError {
      // The next start or new token tries again.
    }
  }

  void _follow() {
    _tokens ??= _messaging.tokenChanges.listen((_) => _registerAgain());
  }

  @override
  Future<void> stop() async {
    _userId = null;
    unawaited(_tokens?.cancel());
    _tokens = null;
    _emit(PushStatus.unavailable);
    // After a logout this has happened already; after an ended login the
    // token must still go.
    await _registration.unregister();
  }

  @override
  Future<void> enable() async {
    final userId = _userId;
    if (userId == null) return;
    if (!await _messaging.askPermission()) return _emit(PushStatus.denied);
    await _settings.setString(pushAgreedKey, userId);
    await _settings.remove(pushDeclinedKey);
    _follow();
    try {
      if (!await _registration.register()) {
        return _emit(PushStatus.unavailable);
      }
    } on ApiError {
      _emit(PushStatus.off);
      rethrow;
    }
    _emit(PushStatus.on);
    // For calls that ring over the lock screen.
    await _system.askFullScreen();
  }

  @override
  Future<void> disable() async {
    final userId = _userId;
    if (userId == null) return;
    await _settings.setString(pushDeclinedKey, userId);
    await _settings.remove(pushAgreedKey);
    unawaited(_tokens?.cancel());
    _tokens = null;
    _emit(PushStatus.off);
    await _registration.unregister();
  }

  /// Stops listening.
  void dispose() {
    unawaited(_events.cancel());
    unawaited(_tokens?.cancel());
    unawaited(_changes.close());
  }
}
