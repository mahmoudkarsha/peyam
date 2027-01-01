import 'dart:async';

import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/data/services/account_api.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/chat_store.dart';
import 'package:mobile/data/services/session_store.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/shared/errors/api_error.dart';
import 'package:sdk_api/sdk_api.dart' show ProfileApi;

/// [SessionRepository] against the API.
class SessionRepositoryRemote implements SessionRepository {
  /// [events] are what the API says about the login in any answer.
  SessionRepositoryRemote({
    required this._api,
    required this._profile,
    required this._phone,
    required this._store,
    required Stream<SessionEvent> events,
    this._beforeSignOut,
  }) {
    _events = events.listen(_onEvent);
  }

  final AccountApi _api;

  /// What still needs the login, such as the registration for notifications.
  final Future<void> Function()? _beforeSignOut;
  final ProfileApi _profile;

  /// Who was signed in last, to open the app without a connection. It is
  /// deleted with everything else at the logout.
  final ChatStore _phone;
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
      // Somebody who is in stays in; the next try says more.
      if (_current is SignedIn && error.hasNoAnswer) return;
      if (error.hasNoAnswer) {
        final me = await _kept();
        if (me != null) return _emit(SignedIn(me));
      }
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
    var me = await _me();
    // With one organization there is nothing to choose.
    if (me.activeOrganizationId == null && me.organizations.length == 1) {
      await _api.setActiveOrganization(me.organizations.single.id);
      me = await _me();
    }
    _emit(SignedIn(me));
  }

  Future<Me> _me() async {
    final answer = (await _profile.getMe()).data!;
    final me = Me(
      id: answer.user.id,
      email: answer.user.email,
      name: answer.user.name,
      activeOrganizationId: answer.activeOrganizationId,
      createsGroups: answer.createsGroups == true,
      organizations: [
        for (final entry in answer.organizations)
          Organization(
            id: entry.id,
            name: entry.name,
            role: _roleOf(entry.role.value),
          ),
      ],
    );
    await _keep(me);
    return me;
  }

  static OrganizationRole _roleOf(String value) =>
      OrganizationRole.values.asNameMap()[value.toLowerCase()] ??
      OrganizationRole.member;

  static const _document = 'me';

  Future<void> _keep(Me me) async {
    try {
      await _phone.write(_document, {
        'id': me.id,
        'email': me.email,
        'name': me.name,
        'activeOrganizationId': me.activeOrganizationId,
        'createsGroups': me.createsGroups,
        'organizations': [
          for (final o in me.organizations)
            {'id': o.id, 'name': o.name, 'role': o.role.name},
        ],
      });
    } on Exception {
      // Without it the app only needs a connection to open.
    }
  }

  Future<Me?> _kept() async {
    try {
      final json = await _phone.read(_document);
      if (json == null) return null;
      return Me(
        id: json['id'] as String,
        email: json['email'] as String,
        name: json['name'] as String,
        activeOrganizationId: json['activeOrganizationId'] as String?,
        createsGroups: json['createsGroups'] == true,
        organizations: [
          for (final o
              in (json['organizations'] as List).cast<Map<String, dynamic>>())
            Organization(
              id: o['id'] as String,
              name: o['name'] as String,
              role: _roleOf(o['role'] as String),
            ),
        ],
      );
    } on Exception {
      return null;
    }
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
      if (await _store.read() != null) {
        await _beforeSignOut?.call();
        await _api.signOut();
      }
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
