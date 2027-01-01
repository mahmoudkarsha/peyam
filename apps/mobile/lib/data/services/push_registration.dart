import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/push_messaging.dart';
import 'package:mobile/shared/settings/settings_store.dart';
import 'package:sdk_api/sdk_api.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Registers this phone for notifications at the API, and takes it back.
class PushRegistration {
  /// [platform] is what the API calls this phone.
  PushRegistration({
    required this._messaging,
    required this._api,
    required this._settings,
    this.platform,
  });

  final PushMessaging _messaging;
  final NotificationsApi _api;
  final SharedPreferencesWithCache _settings;

  /// `ANDROID` or `IOS`; the running phone's when not given.
  final PhonePlatform? platform;

  /// One after the other: a logout waits for a registration on its way.
  Future<void> _last = Future.value();

  Future<T> _inTurn<T>(Future<T> Function() run) {
    final next = _last.then((_) => run());
    _last = next.then((_) {}, onError: (Object _) {});
    return next;
  }

  /// Registers the current token; false when Firebase has none. Throws an
  /// `ApiError`.
  Future<bool> register() => _inTurn(() async {
    final token = await _messaging.token();
    if (token == null) return false;
    final device = (await _api.createPushDevice(
      newPushDevice: NewPushDevice(
        token: token,
        platform:
            platform ??
            (Platform.isIOS ? PhonePlatform.IOS : PhonePlatform.ANDROID),
      ),
    )).data!;
    final before = _settings.getString(pushDeviceKey);
    await _settings.setString(pushDeviceKey, device.id);
    // A new token replaced the old one.
    if (before != null && before != device.id) await _delete(before);
    return true;
  });

  Future<void> _delete(String id) async {
    try {
      await _api.deletePushDevice(deviceId: id);
    } on DioException {
      // Gone already, or the API deletes it with the login.
    }
  }

  /// Takes the registration back, before a logout or when switched off. Never
  /// throws, so nothing keeps the person signed in.
  Future<void> unregister() => _inTurn(() async {
    final id = _settings.getString(pushDeviceKey);
    if (id == null) return;
    await _delete(id);
    await _settings.remove(pushDeviceKey);
    await _messaging.deleteToken();
  });
}

/// The registration of this phone.
final pushRegistrationProvider = Provider<PushRegistration>(
  (ref) => PushRegistration(
    messaging: ref.watch(pushMessagingProvider),
    api: ref.watch(apiClientProvider).sdk.getNotificationsApi(),
    settings: ref.watch(settingsStoreProvider),
  ),
);
