import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/data/repositories/media/media_repository.dart';
import 'package:mobile/l10n/app_localizations.dart';
import 'package:mobile/routing/chat_wiring.dart';
import 'package:mobile/routing/router.dart';
import 'package:mobile/shared/config/env.dart';
import 'package:mobile/shared/errors/error_reporting_observer.dart';
import 'package:mobile/shared/http/retry_failed_load.dart';
import 'package:mobile/shared/i18n/locale_controller.dart';
import 'package:mobile/shared/settings/settings_store.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/themes/theme_mode_controller.dart';
import 'package:mobile/ui/core/ui/kurdish_localizations.dart';
import 'package:mobile/ui/core/ui/picture_scope.dart';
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
  runApp(
    ProviderScope(
      retry: retryFailedLoad,
      observers: const [ErrorReportingObserver()],
      overrides: [settingsStoreProvider.overrideWithValue(settings)],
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
        if (mounted) ref.read(chatWiringProvider).follow(session);
      }),
      fireImmediately: true,
    );
    _lifecycle = AppLifecycleListener(
      onResume: () => ref.read(chatWiringProvider).resume(),
      onHide: () => ref.read(chatWiringProvider).pause(),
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
      routerConfig: ref.watch(routerProvider),
      builder: (context, child) => PictureScope(
        load: (fileId, {required isSmall}) =>
            ref.read(mediaRepositoryProvider).picture(fileId, isSmall: isSmall),
        child: VoiceScope(
          note: (messageId, fileId, color) =>
              VoiceNote(messageId: messageId, fileId: fileId, color: color),
          composer: ({required input, required canRecord, required onSend}) =>
              VoiceComposer(input: input, canRecord: canRecord, onSend: onSend),
          child: child!,
        ),
      ),
    );
  }
}
