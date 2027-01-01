import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/app_form.dart';
import 'package:mobile/ui/core/ui/app_text_field.dart';
import 'package:mobile/ui/core/ui/leave_warning.dart';
import 'package:mobile/ui/second_step/view_models/second_step_view_model.dart';
import 'package:url_launcher/url_launcher.dart';

/// A form that asks for the password before something about the second step.
class PasswordForm extends StatefulWidget {
  /// [onSubmit] gets what was typed.
  const PasswordForm({
    required this.intro,
    required this.submitLabel,
    required this.onSubmit,
    this.footer = const [],
    super.key,
  });

  /// What the password is for.
  final String intro;

  /// The button.
  final String submitLabel;

  /// Does it; throws an `ApiError`.
  final Future<void> Function(String password) onSubmit;

  /// Below the button.
  final List<Widget> footer;

  @override
  State<PasswordForm> createState() => _PasswordFormState();
}

class _PasswordFormState extends State<PasswordForm> {
  var _password = '';

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AppForm(
      submitLabel: widget.submitLabel,
      onSubmit: (_) => widget.onSubmit(_password),
      footer: widget.footer,
      fields: [
        Text(widget.intro),
        AppTextField(
          name: 'password',
          label: l10n.passwordLabel,
          onChanged: (value) => _password = value ?? '',
          isSecret: true,
          isLast: true,
        ),
      ],
    );
  }
}

/// The key for the authenticator app, and the code it makes of it.
class SecondStepKey extends ConsumerStatefulWidget {
  /// While the view model holds a key.
  const SecondStepKey({this.footer = const [], super.key});

  /// Below the button.
  final List<Widget> footer;

  @override
  ConsumerState<SecondStepKey> createState() => _SecondStepKeyState();
}

class _SecondStepKeyState extends ConsumerState<SecondStepKey> {
  var _code = '';

  /// A QR code helps nobody on the same phone: the link opens the app there.
  Future<void> _openApp(String link) async {
    final l10n = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    var opened = false;
    try {
      opened = await launchUrl(
        Uri.parse(link),
        mode: LaunchMode.externalApplication,
      );
    } on Exception {
      // No app takes the link.
    }
    if (!opened) {
      messenger.showSnackBar(SnackBar(content: Text(l10n.secondStepNoApp)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final state = ref.watch(secondStepViewModelProvider);
    final actions = ref.read(secondStepViewModelProvider.notifier);
    return AppForm(
      submitLabel: l10n.verifyButton,
      onSubmit: (_) => actions.confirm(_code.replaceAll(' ', '')),
      footer: widget.footer,
      fields: [
        Text(l10n.secondStepKeyText),
        Text(
          state.secret,
          // Latin letters and digits, also in a right-to-left language.
          textDirection: TextDirection.ltr,
          textAlign: TextAlign.center,
          style: context.texts.titleMedium,
        ),
        OutlinedButton.icon(
          onPressed: () => unawaited(copyText(context, state.secret)),
          icon: const Icon(Icons.copy),
          label: Text(l10n.secondStepCopyKey),
        ),
        OutlinedButton.icon(
          onPressed: () => unawaited(_openApp(state.totpUri)),
          icon: const Icon(Icons.open_in_new),
          label: Text(l10n.secondStepOpenApp),
        ),
        AppTextField(
          name: 'code',
          label: l10n.codeLabel,
          onChanged: (value) => _code = value ?? '',
          keyboardType: TextInputType.number,
          autofillHints: const [AutofillHints.oneTimeCode],
          isLast: true,
        ),
      ],
    );
  }
}

/// The backup codes, shown this one time.
class BackupCodes extends ConsumerWidget {
  /// [onSaved] after the person says that they have them.
  const BackupCodes({required this.onSaved, super.key});

  /// The way on.
  final VoidCallback onSaved;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final codes = ref.watch(
      secondStepViewModelProvider.select((state) => state.backupCodes),
    );
    return LeaveWarning(
      when: true,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(Space.m),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: Space.m,
          children: [
            Text(l10n.secondStepCodesTitle, style: context.texts.titleMedium),
            Text(l10n.secondStepCodesText),
            Text(
              codes.join('\n'),
              textDirection: TextDirection.ltr,
              textAlign: TextAlign.center,
              style: context.texts.titleMedium,
            ),
            OutlinedButton.icon(
              onPressed: () => unawaited(copyText(context, codes.join('\n'))),
              icon: const Icon(Icons.copy),
              label: Text(l10n.copyButton),
            ),
            FilledButton(
              onPressed: onSaved,
              child: Text(l10n.secondStepCodesSaved),
            ),
          ],
        ),
      ),
    );
  }
}

/// Puts a key or the codes on the clipboard, because the person asked for it.
Future<void> copyText(BuildContext context, String text) async {
  final l10n = AppLocalizations.of(context);
  final messenger = ScaffoldMessenger.of(context);
  await Clipboard.setData(ClipboardData(text: text));
  messenger.showSnackBar(SnackBar(content: Text(l10n.copied)));
}
