import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/second_step/view_models/second_step_view_model.dart';
import 'package:mobile/ui/second_step/widgets/second_step_flow.dart';

enum _Change { none, newCodes, turnOff }

/// Turning the second step on and off, and new backup codes.
class SecondStepSettingsScreen extends ConsumerStatefulWidget {
  /// Reached from the settings.
  const SecondStepSettingsScreen({super.key});

  @override
  ConsumerState<SecondStepSettingsScreen> createState() =>
      _SecondStepSettingsScreenState();
}

class _SecondStepSettingsScreenState
    extends ConsumerState<SecondStepSettingsScreen> {
  var _change = _Change.none;

  void _choose(_Change change) => setState(() => _change = change);

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final isOn = ref.watch(secondStepPersonProvider)?.hasSecondStep ?? false;
    final stage = ref.watch(
      secondStepViewModelProvider.select((state) => state.stage),
    );
    final actions = ref.read(secondStepViewModelProvider.notifier);
    final cancel = [
      TextButton(
        onPressed: () => _choose(_Change.none),
        child: Text(l10n.cancelButton),
      ),
    ];
    return AppScreen(
      title: l10n.secondStepCardTitle,
      body: switch (stage) {
        SecondStepStage.codes => BackupCodes(
          onSaved: () {
            _choose(_Change.none);
            unawaited(actions.finish());
          },
        ),
        SecondStepStage.key => const SecondStepKey(),
        SecondStepStage.idle when !isOn => PasswordForm(
          key: const ValueKey('on'),
          intro: l10n.secondStepEnableText,
          submitLabel: l10n.secondStepTurnOn,
          onSubmit: actions.start,
        ),
        SecondStepStage.idle => switch (_change) {
          _Change.none => SingleChildScrollView(
            padding: const EdgeInsets.all(Space.m),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: Space.m,
              children: [
                Text(l10n.secondStepIsOn),
                FilledButton(
                  onPressed: () => _choose(_Change.newCodes),
                  child: Text(l10n.secondStepNewCodes),
                ),
                OutlinedButton(
                  onPressed: () => _choose(_Change.turnOff),
                  child: Text(l10n.secondStepTurnOff),
                ),
              ],
            ),
          ),
          _Change.newCodes => PasswordForm(
            key: const ValueKey('codes'),
            intro: l10n.secondStepNewCodesText,
            submitLabel: l10n.secondStepNewCodes,
            onSubmit: actions.newCodes,
            footer: cancel,
          ),
          _Change.turnOff => PasswordForm(
            key: const ValueKey('off'),
            intro: l10n.secondStepTurnOffText,
            submitLabel: l10n.secondStepTurnOff,
            onSubmit: (password) async {
              await actions.disable(password);
              if (mounted) _choose(_Change.none);
            },
            footer: cancel,
          ),
        },
      },
    );
  }
}
