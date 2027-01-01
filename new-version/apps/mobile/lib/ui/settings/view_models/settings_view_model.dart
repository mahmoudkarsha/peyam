import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/account/account_repository.dart';
import 'package:mobile/data/repositories/notifications/notification_repository.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/push.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/shared/errors/api_error.dart';
import 'package:mobile/shared/i18n/locale_controller.dart';

/// The settings of the person.
class SettingsViewModel extends Notifier<Me?> {
  @override
  Me? build() => switch (ref.watch(sessionProvider)) {
    SignedIn(:final me) => me,
    _ => null,
  };

  /// Changes the app's language, and tells the API, for the emails.
  Future<void> chooseLanguage(String code) async {
    final account = ref.read(accountRepositoryProvider);
    await ref.read(localeProvider.notifier).choose(code);
    try {
      await account.setLanguage(code);
    } on ApiError {
      // The app has the language; the emails follow at the next change.
    }
  }

  /// Switches notifications. Throws an `ApiError`.
  Future<void> setNotifications({required bool on}) {
    final notifications = ref.read(notificationRepositoryProvider);
    return on ? notifications.enable() : notifications.disable();
  }

  /// Ends the login of this phone.
  Future<void> signOut() => ref.read(sessionRepositoryProvider).signOut();
}

/// Where notifications stand.
final settingsPushProvider = Provider<PushStatus>(
  (ref) => ref.watch(pushStatusProvider),
);

/// The view model of the settings.
final settingsViewModelProvider = NotifierProvider<SettingsViewModel, Me?>(
  SettingsViewModel.new,
);
