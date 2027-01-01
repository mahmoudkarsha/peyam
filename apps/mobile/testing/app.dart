import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/account/account_repository.dart';
import 'package:mobile/data/repositories/calls/call_history_repository.dart';
import 'package:mobile/data/repositories/organization/organization_repository.dart';
import 'package:mobile/data/repositories/calls/call_repository.dart';
import 'package:mobile/data/repositories/notifications/notification_repository.dart';
import 'package:mobile/data/services/call_device.dart';
import 'package:mobile/data/services/call_media.dart';
import 'package:mobile/data/services/system_calls.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/repositories/chat/conversation_repository.dart';
import 'package:mobile/data/repositories/media/media_repository.dart';
import 'package:mobile/data/repositories/notice/notice_repository.dart';
import 'package:mobile/data/repositories/registration/registration_repository.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/data/repositories/voice/voice_repository.dart';
import 'package:mobile/data/services/chat_store.dart';
import 'package:mobile/data/services/live_connection.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/main.dart';
import 'package:mobile/routing/router.dart';
import 'package:mobile/shared/config/env.dart';
import 'package:mobile/shared/http/retry_failed_load.dart';
import 'package:mobile/shared/i18n/locale_controller.dart';
import 'package:mobile/shared/settings/settings_store.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shared_preferences_platform_interface/in_memory_shared_preferences_async.dart';
import 'package:shared_preferences_platform_interface/shared_preferences_async_platform_interface.dart';

import 'fakes/account_repository_fake.dart';
import 'fakes/call_device_fake.dart';
import 'fakes/call_history_repository_fake.dart';
import 'fakes/organization_repository_fake.dart';
import 'fakes/call_media_fake.dart';
import 'fakes/call_repository_fake.dart';
import 'fakes/notification_repository_fake.dart';
import 'fakes/system_calls_fake.dart';
import 'fakes/chat_repository_fake.dart';
import 'fakes/chat_store_fake.dart';
import 'fakes/conversation_repository_fake.dart';
import 'fakes/live_connection_fake.dart';
import 'fakes/media_repository_fake.dart';
import 'fakes/notice_repository_fake.dart';
import 'fakes/registration_repository_fake.dart';
import 'fakes/session_repository_fake.dart';
import 'fakes/voice_repository_fake.dart';

/// A settings store in memory, with what was chosen before.
Future<SharedPreferencesWithCache> testSettings([
  Map<String, Object> values = const {},
]) {
  SharedPreferencesAsyncPlatform.instance =
      InMemorySharedPreferencesAsync.withData(values);
  return openSettingsStore();
}

/// The whole app on stand-ins.
class TestApp {
  /// Starts signed out.
  TestApp([Session state = const SignedOut()])
    : session = SessionRepositoryFake(state);

  /// The session.
  final SessionRepositoryFake session;

  /// The own account.
  final account = AccountRepositoryFake();

  /// Sign-up and invitations.
  final registration = RegistrationRepositoryFake();

  /// The chats.
  final chat = ChatRepositoryFake();

  /// Conversations and contacts.
  final conversations = ConversationRepositoryFake();

  /// Files.
  final media = MediaRepositoryFake();

  /// Microphone and player.
  final voice = VoiceRepositoryFake();

  /// The recording notice.
  final notices = NoticeRepositoryFake();

  /// The live connection.
  final live = LiveConnectionFake();

  /// The calls.
  final calls = CallRepositoryFake();

  /// The past calls.
  final history = CallHistoryRepositoryFake();

  /// The plan of the organization.
  final organization = OrganizationRepositoryFake();

  /// Notifications.
  final notifications = NotificationRepositoryFake();

  /// The phone's call screen.
  final system = SystemCallsFake();

  /// What a call needs of the phone.
  final device = CallDeviceFake();

  /// What is on the phone.
  final phone = ChatStoreFake();

  /// The app's container, after [pump].
  late ProviderContainer container;

  /// Opens the app at [route], in this language and look.
  Future<void> pump(
    WidgetTester tester, {
    String? route,
    String language = 'en',
    Brightness brightness = Brightness.light,
  }) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final settings = await testSettings({
      languageKey: language,
      themeModeKey: brightness.name,
    });
    container = ProviderContainer(
      retry: retryFailedLoad,
      overrides: [
        settingsStoreProvider.overrideWithValue(settings),
        phoneLocalesProvider.overrideWithValue(const [Locale('en')]),
        envProvider.overrideWithValue(
          const Env(
            apiUrl: 'https://api.example.com',
            webUrl: 'https://chat.example.com',
            platformName: 'Test Platform',
          ),
        ),
        sessionRepositoryProvider.overrideWithValue(session),
        accountRepositoryProvider.overrideWithValue(account),
        registrationRepositoryProvider.overrideWithValue(registration),
        chatStoreProvider.overrideWithValue(phone),
        liveConnectionProvider.overrideWithValue(live),
        chatRepositoryProvider.overrideWithValue(chat),
        conversationRepositoryProvider.overrideWithValue(conversations),
        mediaRepositoryProvider.overrideWithValue(media),
        voiceRepositoryProvider.overrideWithValue(voice),
        noticeRepositoryProvider.overrideWithValue(notices),
        callRepositoryProvider.overrideWithValue(calls),
        notificationRepositoryProvider.overrideWithValue(notifications),
        callHistoryRepositoryProvider.overrideWithValue(history),
        organizationRepositoryProvider.overrideWithValue(organization),
        systemCallsProvider.overrideWithValue(system),
        callDeviceProvider.overrideWithValue(device),
        callMediaProvider.overrideWithValue(CallMediaFake()),
      ],
    );
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(container: container, child: const App()),
    );
    await tester.pump();
    // The app looks at the stored login when it starts.
    session.calls.remove('restore');
    if (route != null) go(route);
    await settle(tester);
  }

  /// Moves to another address.
  void go(String route) => container.read(routerProvider).go(route);

  /// The address on the screen.
  String get path => container.read(routerProvider).state.uri.toString();

  /// Waits for loading and transitions. A spinner never settles, so this pumps
  /// a fixed time.
  Future<void> settle(WidgetTester tester) async {
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
  }
}
