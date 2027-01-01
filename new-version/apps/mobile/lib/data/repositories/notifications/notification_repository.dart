import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/notifications/notification_repository_remote.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/push_messaging.dart';
import 'package:mobile/data/services/push_registration.dart';
import 'package:mobile/data/services/system_calls.dart';
import 'package:mobile/domain/models/push.dart';
import 'package:mobile/shared/settings/settings_store.dart';

/// Notifications on this phone: whether the person agreed, the registration,
/// and what arrives.
abstract interface class NotificationRepository {
  /// Where they stand.
  PushStatus get current;

  /// Every change of that.
  Stream<PushStatus> get changes;

  /// Tapped notifications, and where they lead.
  Stream<PushTarget> get opened;

  /// Notifications while the app is on the screen, by their type.
  Stream<String> get received;

  /// For the signed-in person: registers again when they agreed before.
  Future<void> start(String userId);

  /// Nobody is signed in.
  Future<void> stop();

  /// The person wants them: asks the phone and registers. Throws an `ApiError`.
  Future<void> enable();

  /// "Not now", or switched off.
  Future<void> disable();

  /// The tapped notification that started the app, once.
  Future<PushTarget?> startedBy();
}

/// The notification repository.
final notificationRepositoryProvider = Provider<NotificationRepository>((ref) {
  final repository = NotificationRepositoryRemote(
    messaging: ref.watch(pushMessagingProvider),
    registration: ref.watch(pushRegistrationProvider),
    api: ref.watch(apiClientProvider).sdk.getNotificationsApi(),
    settings: ref.watch(settingsStoreProvider),
    system: ref.watch(systemCallsProvider),
    events: ref.watch(apiClientProvider).sessionEvents,
  );
  ref.onDispose(repository.dispose);
  return repository;
});

/// Where notifications stand.
final pushStatusProvider = NotifierProvider<PushStatusNotifier, PushStatus>(
  PushStatusNotifier.new,
);

/// Follows the repository.
class PushStatusNotifier extends Notifier<PushStatus> {
  @override
  PushStatus build() {
    final repository = ref.watch(notificationRepositoryProvider);
    final subscription = repository.changes.listen((next) => state = next);
    ref.onDispose(subscription.cancel);
    return repository.current;
  }
}
