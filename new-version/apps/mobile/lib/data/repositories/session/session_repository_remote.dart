import 'dart:async';

import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/data/services/account_api.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/session_store.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/shared/errors/api_error.dart';

/// [SessionRepository] against the API.
class SessionRepositoryRemote implements SessionRepository {
  /// [events] are what the API says about the login in any answer.
  SessionRepositoryRemote({
    required this._api,
    required this._store,
    required Stream<SessionEvent> events,
  }) {
    _events = events.listen(_onEvent);
  }

  final AccountApi _api;
  final SessionStore _store;
  late final StreamSubscription<SessionEvent> _events;
  final _changes = StreamController<Session>.broadcast(sync: true);
  Session _current = const SessionLoading();

  @override
  Session get current => _current;

  @override
  Stream<Session> get changes => _changes.stream;

  void _emit(Session next) {
    _current = next;
    if (!_changes.isClosed) _changes.add(next);
  }

  @override
  Future<void> restore() async {
    if (await _store.read() == null) return _emit(const SignedOut());
    try {
      await _load();
    } on ApiError catch (error) {
      // A 401 or a temporary password has been handled by the event already.
      if (_current is SignedOut || _current is NewPasswordNeeded) return;
      _emit(
        SessionFailed(noConnection: error.hasNoAnswer, code: error.rawCode),
      );
    }
  }

  Future<void> _load() async {
    final user = await _api.session();
    if (user == null) {
      await _store.clear();
      return _emit(const SignedOut(ended: true));
    }
    if (user['mustChangePassword'] == true) {
      return _emit(const NewPasswordNeeded());
    }
    var me = _meOf(await _api.me());
    // With one organization there is nothing to choose.
    if (me.activeOrganization == null && me.organizations.length == 1) {
      await _api.setActiveOrganization(me.organizations.single.id);
      me = _meOf(await _api.me());
    }
    _emit(SignedIn(me));
  }

  static Me _meOf(Json json) {
    final user = json['user'] as Json;
    return Me(
      id: user['id'] as String,
      email: user['email'] as String,
      name: user['name'] as String,
      activeOrganizationId: json['activeOrganizationId'] as String?,
      organizations: [
        for (final entry in (json['organizations'] as List).cast<Json>())
          Organization(
            id: entry['id'] as String,
            name: entry['name'] as String,
            role:
                OrganizationRole.values.asNameMap()['${entry['role']}'
                    .toLowerCase()] ??
                OrganizationRole.member,
          ),
      ],
    );
  }

  Future<void> _onEvent(SessionEvent event) async {
    switch (event) {
      case SessionEvent.ended:
        _emit(const SignedOut(ended: true));
        await _store.clear();
      case SessionEvent.passwordChangeRequired:
        _emit(const NewPasswordNeeded());
    }
  }

  @override
  Future<void> signIn(String email, String password) async {
    await _store.clear();
    if (await _api.signIn(email, password)) {
      return _emit(const SecondStepNeeded());
    }
    await restore();
  }

  @override
  Future<void> verifySecondStep(String code, {required bool isRecovery}) async {
    await _api.verifySecondStep(code, isRecovery: isRecovery);
    await restore();
  }

  @override
  Future<void> replaceTemporaryPassword(String current, String next) async {
    await _api.changePassword(current, next);
    await restore();
  }

  @override
  Future<void> chooseOrganization(String id) async {
    await _api.setActiveOrganization(id);
    await restore();
  }

  @override
  Future<void> signOut() async {
    try {
      if (await _store.read() != null) await _api.signOut();
    } on ApiError {
      // The phone forgets the login in any case.
    }
    await _store.clear();
    _emit(const SignedOut());
  }

  /// Stops listening.
  void dispose() {
    unawaited(_events.cancel());
    unawaited(_changes.close());
  }
}
