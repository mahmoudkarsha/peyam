import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/authentication/view_models/second_step_view_model.dart';
import 'package:mobile/ui/core/ui/app_form.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/app_text_field.dart';
import 'package:mobile/ui/core/ui/language_button.dart';

/// The code of the authenticator app, or a recovery code.
class SecondStepScreen extends ConsumerStatefulWidget {
  /// After the password of a person with a second step.
  const SecondStepScreen({super.key});

  @override
  ConsumerState<SecondStepScreen> createState() => _SecondStepScreenState();
}

class _SecondStepScreenState extends ConsumerState<SecondStepScreen> {
  String? _code;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final isRecovery = ref.watch(secondStepViewModelProvider);
    final actions = ref.read(secondStepViewModelProvider.notifier);
    return AppScreen(
      title: l10n.secondStepTitle,
      actions: const [LanguageButton()],
      body: AppForm(
        key: ValueKey(isRecovery),
        submitLabel: l10n.verifyButton,
        onSubmit: (_) => actions.verify(_code!),
        fields: [
          Text(isRecovery ? l10n.recoveryIntro : l10n.secondStepIntro),
          AppTextField(
            name: 'code',
            label: isRecovery ? l10n.recoveryLabel : l10n.codeLabel,
            onChanged: (value) => _code = value,
            keyboardType: isRecovery
                ? TextInputType.visiblePassword
                : TextInputType.number,
            autofillHints: const [AutofillHints.oneTimeCode],
            isLast: true,
          ),
        ],
        footer: [
          TextButton(
            onPressed: actions.toggleRecovery,
            child: Text(
              isRecovery ? l10n.useAppCode : l10n.useRecoveryCode,
              textAlign: TextAlign.center,
            ),
          ),
          TextButton(onPressed: actions.cancel, child: Text(l10n.backToSignIn)),
        ],
      ),
    );
  }
}
