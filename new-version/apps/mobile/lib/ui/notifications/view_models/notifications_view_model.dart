import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/notifications/notification_repository.dart';
import 'package:mobile/domain/models/push.dart';

/// The question whether the person wants notifications.
class NotificationsViewModel extends Notifier<PushStatus> {
  @override
  PushStatus build() => ref.watch(pushStatusProvider);

  /// Yes. Throws an `ApiError`.
  Future<void> enable() => ref.read(notificationRepositoryProvider).enable();

  /// Not now.
  Future<void> later() => ref.read(notificationRepositoryProvider).disable();
}

/// The view model of the question.
final notificationsViewModelProvider =
    NotifierProvider<NotificationsViewModel, PushStatus>(
      NotificationsViewModel.new,
    );
