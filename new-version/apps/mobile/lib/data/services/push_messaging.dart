import 'dart:async';
import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// The fields of a notification (`docs/migration/contract-rules.md`).
typedef PushData = Map<String, String>;

/// Firebase Cloud Messaging, or nothing in a build without its configuration.
abstract interface class PushMessaging {
  /// The app was built with the configuration of a Firebase project.
  Future<bool> get isAvailable;

  /// Asks when it isn't allowed yet.
  Future<bool> askPermission();

  /// The address of this phone at Firebase. Never logged.
  Future<String?> token();

  /// New tokens.
  Stream<String> get tokenChanges;

  /// Forgets the token: nothing arrives any more.
  Future<void> deleteToken();

  /// Notifications while the app is on the screen.
  Stream<PushData> get received;

  /// Notifications that the person tapped.
  Stream<PushData> get opened;

  /// The tapped one that started the app.
  Future<PushData?> startedBy();
}

/// A notification as it arrived, with text values only.
PushData pushData(Map<String, dynamic> data) => {
  for (final entry in data.entries) entry.key: '${entry.value}',
};

/// [PushMessaging] with Firebase. Every failure means "no notifications".
class FirebasePushMessaging implements PushMessaging {
  /// [background] handles what comes while the app isn't running.
  FirebasePushMessaging({this.background});

  /// A top-level function.
  final Future<void> Function(RemoteMessage message)? background;

  Future<bool>? _ready;

  @override
  Future<bool> get isAvailable => _ready ??= _initialize();

  Future<bool> _initialize() async {
    try {
      // Reads `google-services.json` or `GoogleService-Info.plist` of the
      // build; without them it throws.
      await Firebase.initializeApp();
    } on Object {
      return false;
    }
    if (background case final handler?) {
      FirebaseMessaging.onBackgroundMessage(handler);
    }
    return true;
  }

  Future<T> _try<T>(Future<T> Function() run, T otherwise) async {
    if (!await isAvailable) return otherwise;
    try {
      return await run();
    } on Exception {
      return otherwise;
    }
  }

  @override
  Future<bool> askPermission() => _try(() async {
    final settings = await FirebaseMessaging.instance.requestPermission();
    return settings.authorizationStatus == AuthorizationStatus.authorized ||
        settings.authorizationStatus == AuthorizationStatus.provisional;
  }, false);

  @override
  Future<String?> token() => _try(() async {
    // Apple's token comes first; without it Firebase has none.
    if (Platform.isIOS &&
        await FirebaseMessaging.instance.getAPNSToken() == null) {
      return null;
    }
    // The server addresses a phone by its token; the newer way of the
    // library (`register`) gives an installation ID instead.
    // ignore: deprecated_member_use
    return FirebaseMessaging.instance.getToken();
  }, null);

  Stream<T> _stream<T>(Stream<T> Function() of) async* {
    if (await isAvailable) yield* of();
  }

  @override
  Stream<String> get tokenChanges =>
      // ignore: deprecated_member_use, as for the token above.
      _stream(() => FirebaseMessaging.instance.onTokenRefresh);

  @override
  Future<void> deleteToken() =>
      // ignore: deprecated_member_use, as for the token above.
      _try(() => FirebaseMessaging.instance.deleteToken(), null);

  @override
  Stream<PushData> get received =>
      _stream(() => FirebaseMessaging.onMessage.map((m) => pushData(m.data)));

  @override
  Stream<PushData> get opened => _stream(
    () => FirebaseMessaging.onMessageOpenedApp.map((m) => pushData(m.data)),
  );

  @override
  Future<PushData?> startedBy() => _try(() async {
    final message = await FirebaseMessaging.instance.getInitialMessage();
    return message == null ? null : pushData(message.data);
  }, null);
}

/// The messaging; `main()` gives it the handler for the background.
final pushMessagingProvider = Provider<PushMessaging>(
  (ref) => FirebasePushMessaging(),
);
