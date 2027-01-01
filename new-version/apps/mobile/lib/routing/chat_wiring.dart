import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/repositories/chat/chat_scope.dart';
import 'package:mobile/data/repositories/organization/organization_repository.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/data/services/chat_store.dart';
import 'package:mobile/data/services/live_connection.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/session.dart';

/// Joins the login to the chats: they start for a person in an organization,
/// stop when that changes, and everything of them is deleted at the logout.
class ChatWiring {
  /// Reads the providers when it needs them.
  ChatWiring(this._ref) {
    _subscriptions
      ..add(
        _ref.read(liveConnectionProvider).ended.listen((reason) {
          final repository = _ref.read(sessionRepositoryProvider)
            ..endedBecause(reason);
          // The API says why when it is asked: signed out, removed or
          // suspended.
          unawaited(repository.restore());
        }),
      )
      ..add(
        _ref.read(liveConnectionProvider).connected.listen((connected) {
          final session = _ref.read(sessionProvider);
          // The person may have been loaded from the phone, without a
          // connection.
          if (connected && session is SignedIn) {
            unawaited(_ref.read(sessionRepositoryProvider).restore());
          }
        }),
      );
  }

  final Ref _ref;
  final _subscriptions = <StreamSubscription<Object?>>[];

  /// Called with every state of the login.
  void follow(Session session) {
    final ChatScope? scope = switch (session) {
      SignedIn(:final me) when me.activeOrganizationId != null => (
        userId: me.id,
        organizationId: me.activeOrganizationId!,
      ),
      _ => null,
    };
    // Loading again says nothing about who it is.
    if (session is SessionLoading || session is SessionFailed) return;
    _ref
        .read(organizationScopeProvider.notifier)
        .set(
          scope == null || session is! SignedIn
              ? null
              : (
                  organizationId: scope.organizationId,
                  isOwner:
                      session.me.activeOrganization?.role ==
                      OrganizationRole.owner,
                ),
        );
    final notifier = _ref.read(chatScopeProvider.notifier);
    if (_ref.read(chatScopeProvider) != scope) {
      notifier.set(scope);
      unawaited(_ref.read(chatRepositoryProvider)?.start() ?? Future.value());
    }
    if (session is SignedOut) unawaited(_ref.read(chatStoreProvider).wipe());
  }

  /// The app came back to the front.
  void resume() {
    unawaited(_ref.read(chatRepositoryProvider)?.resume() ?? Future.value());
    // The plan ends by its date, which nothing announces.
    unawaited(
      _ref.read(organizationRepositoryProvider)?.load() ?? Future.value(),
    );
  }

  /// The app went to the back.
  void pause() => _ref.read(chatRepositoryProvider)?.pause();

  /// Stops listening.
  void dispose() {
    for (final subscription in _subscriptions) {
      unawaited(subscription.cancel());
    }
  }
}

/// The wiring of the chats; the app keeps it.
final chatWiringProvider = Provider<ChatWiring>((ref) {
  final wiring = ChatWiring(ref);
  ref.onDispose(wiring.dispose);
  return wiring;
});
