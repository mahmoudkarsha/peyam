import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/language_button.dart';
import 'package:mobile/ui/core/ui/message_view.dart';
import 'package:mobile/ui/second_step/view_models/second_step_view_model.dart';
import 'package:mobile/ui/second_step/widgets/second_step_flow.dart';

/// The organization asks for a second step, and this login can't be used
/// without one.
class SecondStepSetupScreen extends ConsumerWidget {
  /// Where `SECOND_STEP_REQUIRED` leads.
  const SecondStepSetupScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final me = ref.watch(secondStepPersonProvider);
    final stage = ref.watch(
      secondStepViewModelProvider.select((state) => state.stage),
    );
    final actions = ref.read(secondStepViewModelProvider.notifier);
    if (me == null) return const Scaffold(body: LoadingView());
    // Other organizations may not ask for it.
    final ways = [
      for (final organization in me.organizations)
        if (organization.id != me.activeOrganizationId)
          TextButton(
            onPressed: () => unawaited(actions.switchTo(organization.id)),
            child: Text(
              l10n.secondStepWorkIn(organization.name),
              textAlign: TextAlign.center,
            ),
          ),
      TextButton(
        onPressed: () => unawaited(actions.signOut()),
        child: Text(l10n.signOut),
      ),
    ];
    return AppScreen(
      title: l10n.secondStepSetupTitle,
      actions: const [LanguageButton()],
      body: switch (stage) {
        SecondStepStage.codes => BackupCodes(
          onSaved: () => unawaited(actions.finish()),
        ),
        SecondStepStage.key => SecondStepKey(footer: ways),
        // The factor is on already: only a new sign-in uses it.
        SecondStepStage.idle when me.hasSecondStep => SingleChildScrollView(
          padding: const EdgeInsets.all(Space.m),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: Space.m,
            children: [
              Text(l10n.secondStepAgainText),
              FilledButton(
                onPressed: () => unawaited(actions.signOut()),
                child: Text(l10n.secondStepSignInAgain),
              ),
              ...ways,
            ],
          ),
        ),
        SecondStepStage.idle => PasswordForm(
          intro: l10n.secondStepSetupText,
          submitLabel: l10n.secondStepTurnOn,
          onSubmit: actions.start,
          footer: ways,
        ),
      },
    );
  }
}
