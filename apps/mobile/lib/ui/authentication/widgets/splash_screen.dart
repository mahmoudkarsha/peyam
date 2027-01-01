import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/shared/config/env.dart';
import 'package:mobile/ui/authentication/view_models/splash_view_model.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/core/ui/message_view.dart';

/// Shown while the stored login is looked at.
class SplashScreen extends ConsumerWidget {
  /// The first screen.
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final session = ref.watch(splashViewModelProvider);
    final actions = ref.read(splashViewModelProvider.notifier);
    return AppScreen(
      title: ref.watch(envProvider).platformName,
      body: switch (session) {
        SessionFailed(:final noConnection, :final code) => Center(
          child: SingleChildScrollView(
            child: MessageView(
              icon: Icons.cloud_off,
              text: noConnection ? l10n.unreachable : codeText(l10n, code),
              action: Column(
                children: [
                  FilledButton(
                    onPressed: actions.retry,
                    child: Text(l10n.screenTryAgain),
                  ),
                  TextButton(
                    onPressed: actions.signOut,
                    child: Text(l10n.signOut),
                  ),
                ],
              ),
            ),
          ),
        ),
        _ => const LoadingView(),
      },
    );
  }
}
