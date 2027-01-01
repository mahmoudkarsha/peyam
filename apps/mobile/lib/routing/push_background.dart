import 'package:dio/dio.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_callkit_incoming/entities/entities.dart';
import 'package:mobile/data/services/call_texts.dart';
import 'package:mobile/data/services/push_messaging.dart';
import 'package:mobile/data/services/session_store.dart';
import 'package:mobile/data/services/system_calls.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/shared/config/env.dart';
import 'package:mobile/shared/i18n/languages.dart';
import 'package:mobile/shared/settings/settings_store.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// The texts that the system shows of calls, in this language.
CallTexts callTextsOf(Locale locale) {
  final l10n = lookupAppLocalizations(locale);
  return (
    channel: l10n.callChannel,
    ongoing: l10n.callOngoingNotification,
    recorded: l10n.callRecordedTitle,
    sharing: l10n.callShareScreen,
    voice: l10n.callVoice,
    video: l10n.callVideo,
    accept: l10n.callAccept,
    decline: l10n.callDecline,
    missed: l10n.callMissed,
    messages: l10n.messagesChannel,
  );
}

/// The app's language, in a part of the app that has no providers.
Future<Locale> _language() async {
  final chosen = await SharedPreferencesAsync().getString(languageKey);
  return resolveLocale(
    chosen,
    WidgetsBinding.instance.platformDispatcher.locales,
  );
}

/// Rings, or stops ringing, while the app isn't running.
Future<void> showPush(PushData data, SystemCalls system) async {
  final callId = data['callId'];
  if (callId == null) return;
  switch (data['type']) {
    case 'CALL_RINGING':
      await system.ring(
        callId: callId,
        name: data['callerName'] ?? '',
        video: data['video'] == 'true' || data['video'] == '1',
        recorded: data['recorded'] == 'true' || data['recorded'] == '1',
      );
    case 'CALL_ENDED':
      await system.end(callId);
  }
}

/// What Firebase calls while the app is closed. Nothing of it is logged.
@pragma('vm:entry-point')
Future<void> handlePushInBackground(RemoteMessage message) async {
  WidgetsFlutterBinding.ensureInitialized();
  final texts = callTextsOf(await _language());
  await showPush(pushData(message.data), CallKitSystemCalls(() => texts));
}

/// "Decline" on the phone's call screen while the app is closed: the caller
/// hears it at once instead of after the ringing time.
@pragma('vm:entry-point')
Future<void> handleCallEventInBackground(CallEvent event) async {
  if (event is! CallEventActionCallDecline) return;
  WidgetsFlutterBinding.ensureInitialized();
  final token = await SecureSessionStore().read();
  if (token == null) return;
  final api = const Env.fromBuild().apiUrl;
  final dio = Dio(BaseOptions(baseUrl: api));
  try {
    await dio.post<void>(
      '/v1/calls/${Uri.encodeComponent(event.callKitParams.id)}/reject',
      options: Options(
        headers: {
          'authorization': 'Bearer $token',
          'origin': Uri.parse(api).origin,
        },
      ),
    );
  } on DioException {
    // It stops ringing at the caller by itself.
  } finally {
    dio.close();
  }
}
