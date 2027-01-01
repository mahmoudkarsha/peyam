import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/calls/call_repository.dart';
import 'package:mobile/data/repositories/notifications/notification_repository.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/data/services/call_device.dart';
import 'package:mobile/data/services/system_calls.dart';
import 'package:mobile/domain/models/push.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/routing/router.dart';
import 'package:mobile/routing/routes.dart';

/// Joins the login to calls and notifications: they start for a person in an
/// organization, the phone's call screen reaches the calls, and a tapped
/// notification leads to its conversation.
class CallWiring {
  /// Reads the providers when it needs them.
  CallWiring(this._ref) {
    final system = _ref.read(systemCallsProvider);
    final notifications = _ref.read(notificationRepositoryProvider);
    _subscriptions
      ..add(
        system.actions.listen((action) {
          final calls = _ref.read(callRepositoryProvider);
          unawaited(
            (action.isAccept
                    ? calls?.answerFromSystem(action.callId)
                    : calls?.rejectFromSystem(action.callId)) ??
                Future.value(),
          );
        }),
      )
      ..add(notifications.opened.listen(_open))
      ..add(
        // The live connection says the rest; a call may be faster this way.
        notifications.received.listen((type) {
          if (type.startsWith('CALL_')) {
            unawaited(
              _ref.read(callRepositoryProvider)?.refresh() ?? Future.value(),
            );
          }
        }),
      );
    unawaited(
      notifications.startedBy().then((target) {
        if (target != null) _open(target);
      }),
    );
  }

  final Ref _ref;
  final _subscriptions = <StreamSubscription<Object?>>[];

  /// A tapped notification while the login is still being looked at.
  PushTarget? _waiting;

  /// Called with every state of the login.
  void follow(Session session) {
    if (session is SessionLoading || session is SessionFailed) return;
    final notifications = _ref.read(notificationRepositoryProvider);
    final scope = switch (session) {
      SignedIn(:final me) when me.activeOrganizationId != null =>
        '${me.activeOrganizationId}/${me.id}',
      _ => null,
    };
    if (_ref.read(callScopeProvider) != scope) {
      _ref.read(callScopeProvider.notifier).set(scope);
      unawaited(_start());
    }
    if (session case SignedIn(:final me) when scope != null) {
      unawaited(_ref.read(callDeviceProvider).prepare());
      unawaited(notifications.start(me.id));
      if (_waiting case final target?) {
        _waiting = null;
        _open(target);
      }
    } else if (session is SignedOut) {
      _waiting = null;
      unawaited(notifications.stop());
      unawaited(_ref.read(systemCallsProvider).endAll());
    }
  }

  Future<void> _start() async {
    final calls = _ref.read(callRepositoryProvider);
    if (calls == null) return;
    await calls.start();
    // Answered on the phone's screen while the app wasn't running.
    for (final id in await _ref.read(systemCallsProvider).answered()) {
      await calls.answerFromSystem(id);
    }
  }

  void _open(PushTarget target) {
    final session = _ref.read(sessionProvider);
    if (session is! SignedIn) {
      if (session is! SignedOut) _waiting = target;
      return;
    }
    unawaited(_goTo(session, target));
  }

  Future<void> _goTo(SignedIn session, PushTarget target) async {
    if (session.me.activeOrganizationId != target.organizationId) {
      // Only one of the own organizations.
      if (!session.me.organizations.any((o) => o.id == target.organizationId)) {
        return;
      }
      try {
        await _ref
            .read(sessionRepositoryProvider)
            .chooseOrganization(target.organizationId);
      } on Exception {
        return;
      }
    }
    _ref.read(routerProvider).go(Routes.conversation(target.conversationId));
  }

  /// The app came to the front.
  void resume() {
    final calls = _ref.read(callRepositoryProvider);
    calls?.setInFront(value: true);
    unawaited(calls?.refresh() ?? Future.value());
  }

  /// The app went to the back.
  void pause() => _ref.read(callRepositoryProvider)?.setInFront(value: false);

  /// Stops listening.
  void dispose() {
    for (final subscription in _subscriptions) {
      unawaited(subscription.cancel());
    }
  }
}

/// The wiring of calls and notifications; the app keeps it.
final callWiringProvider = Provider<CallWiring>((ref) {
  final wiring = CallWiring(ref);
  ref.onDispose(wiring.dispose);
  return wiring;
});
