import 'dart:async';

import 'package:flutter_callkit_incoming/flutter_callkit_incoming.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/data/repositories/media/media_repository.dart';
import 'package:mobile/data/repositories/organization/organization_repository.dart';
import 'package:mobile/data/services/call_media.dart';
import 'package:mobile/data/services/call_texts.dart';
import 'package:mobile/data/services/push_messaging.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/routing/call_wiring.dart';
import 'package:mobile/routing/chat_wiring.dart';
import 'package:mobile/routing/push_background.dart';
import 'package:mobile/routing/router.dart';
import 'package:mobile/shared/config/env.dart';
import 'package:mobile/shared/errors/error_reporting_observer.dart';
import 'package:mobile/shared/http/retry_failed_load.dart';
import 'package:mobile/shared/i18n/locale_controller.dart';
import 'package:mobile/shared/settings/settings_store.dart';
import 'package:mobile/ui/calls/widgets/call_entry.dart';
import 'package:mobile/ui/calls/widgets/call_overlay.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/call_scope.dart';
import 'package:mobile/ui/core/ui/video_scope.dart';
import 'package:mobile/ui/core/themes/theme_mode_controller.dart';
import 'package:mobile/ui/core/ui/kurdish_localizations.dart';
import 'package:mobile/ui/core/ui/picture_scope.dart';
import 'package:mobile/ui/core/ui/read_only_scope.dart';
import 'package:mobile/ui/core/ui/voice_scope.dart';
import 'package:mobile/ui/voice_notes/widgets/voice_composer.dart';
import 'package:mobile/ui/voice_notes/widgets/voice_note.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

Future<void> main() async {
  // The tracker is GlitchTip; without a DSN it does nothing (OBS-FE-06).
  await SentryFlutter.init((options) {
    options
      ..dsn = const String.fromEnvironment('GLITCHTIP_DSN')
      ..environment = const String.fromEnvironment('ENVIRONMENT')
      ..release = const String.fromEnvironment('APP_VERSION')
      ..sendDefaultPii = false
      ..enableAutoSessionTracking = false
      ..tracesSampleRate = 0;
  }, appRunner: _start);
}

Future<void> _start() async {
  WidgetsFlutterBinding.ensureInitialized();
  final settings = await openSettingsStore();
  try {
    await FlutterCallkitIncoming.onBackgroundMessage(
      handleCallEventInBackground,
    );
  } on Exception {
    // Without it, a rejected call rings on at the caller until it times out.
  }
  runApp(
    ProviderScope(
      retry: retryFailedLoad,
      observers: const [ErrorReportingObserver()],
      overrides: [
        settingsStoreProvider.overrideWithValue(settings),
        callTextsProvider.overrideWith(
          (ref) =>
              () => callTextsOf(ref.read(localeProvider)),
        ),
        pushMessagingProvider.overrideWithValue(
          FirebasePushMessaging(background: handlePushInBackground),
        ),
      ],
      child: const App(),
    ),
  );
}

/// The app.
class App extends ConsumerStatefulWidget {
  /// Needs a [ProviderScope] above it.
  const App({super.key});

  @override
  ConsumerState<App> createState() => _AppState();
}

class _AppState extends ConsumerState<App> {
  AppLifecycleListener? _lifecycle;

  @override
  void initState() {
    super.initState();
    unawaited(ref.read(sessionRepositoryProvider).restore());
    // After the first frame's work: providers aren't changed while building.
    ref.listenManual(
      sessionProvider,
      (_, session) => scheduleMicrotask(() {
        if (!mounted) return;
        ref.read(chatWiringProvider).follow(session);
        ref.read(callWiringProvider).follow(session);
      }),
      fireImmediately: true,
    );
    _lifecycle = AppLifecycleListener(
      onResume: () {
        ref.read(chatWiringProvider).resume();
        ref.read(callWiringProvider).resume();
      },
      onHide: () {
        ref.read(chatWiringProvider).pause();
        ref.read(callWiringProvider).pause();
      },
    );
  }

  @override
  void dispose() {
    _lifecycle?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final locale = ref.watch(localeProvider);
    final isArabic = locale.languageCode == 'ar';
    final router = ref.watch(routerProvider);
    return MaterialApp.router(
      onGenerateTitle: (_) => ref.read(envProvider).platformName,
      theme: appTheme(Brightness.light, isArabic: isArabic),
      darkTheme: appTheme(Brightness.dark, isArabic: isArabic),
      themeMode: ref.watch(themeModeProvider),
      locale: locale,
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: const [
        AppLocalizations.delegate,
        // Before Flutter's own, which don't know Kurmanji.
        ...kurdishDelegates,
        ...GlobalMaterialLocalizations.delegates,
      ],
      routerConfig: router,
      builder: (context, child) => Consumer(
        builder: (context, ref, screens) => ReadOnlyScope(
          state: ref.watch(organizationProvider),
          child: screens!,
        ),
        child: PictureScope(
          load: (fileId, {required isSmall}) => ref
              .read(mediaRepositoryProvider)
              .picture(fileId, isSmall: isSmall),
          child: VoiceScope(
            note: (messageId, fileId, color) =>
                VoiceNote(messageId: messageId, fileId: fileId, color: color),
            composer: ({required input, required canRecord, required onSend}) =>
                VoiceComposer(
                  input: input,
                  canRecord: canRecord,
                  onSend: onSend,
                ),
            child: VideoScope(
              view: (feed, {required mirror, required contain}) => ref
                  .read(callMediaProvider)
                  .view(feed, mirror: mirror, contain: contain),
              child: CallScope(
                buttons: (conversation) =>
                    CallButtons(conversation: conversation),
                banner: (conversation) =>
                    CallBanner(conversation: conversation),
                child: CallOverlay(
                  backButtons: router.backButtonDispatcher,
                  child: child!,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
