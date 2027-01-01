import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/authentication/view_models/temporary_password_view_model.dart';
import 'package:mobile/ui/core/ui/app_form.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/app_text_field.dart';
import 'package:mobile/ui/core/ui/language_button.dart';
import 'package:mobile/ui/core/ui/password_fields.dart';

/// Replaces a temporary password. Nothing else works until then.
class TemporaryPasswordScreen extends ConsumerStatefulWidget {
  /// After the sign-in with a temporary password.
  const TemporaryPasswordScreen({super.key});

  @override
  ConsumerState<TemporaryPasswordScreen> createState() =>
      _TemporaryPasswordScreenState();
}

class _TemporaryPasswordScreenState
    extends ConsumerState<TemporaryPasswordScreen> {
  String? _current;
  String? _next;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final actions = ref.read(temporaryPasswordViewModelProvider.notifier);
    ref.watch(temporaryPasswordViewModelProvider);
    return AppScreen(
      title: l10n.temporaryTitle,
      actions: const [LanguageButton()],
      body: AppForm(
        submitLabel: l10n.savePassword,
        onSubmit: (_) => actions.replace(_current!, _next!),
        fields: [
          Text(l10n.temporaryIntro),
          AppTextField(
            name: 'currentPassword',
            label: l10n.currentPasswordLabel,
            onChanged: (value) => _current = value,
            isSecret: true,
          ),
          NewPasswordFields(
            name: 'newPassword',
            onChanged: (value) => _next = value,
          ),
        ],
        footer: [
          TextButton(onPressed: actions.signOut, child: Text(l10n.signOut)),
        ],
      ),
    );
  }
}
