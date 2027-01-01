import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';

import '../themes/app_sizes.dart';
import 'app_text_field.dart';
import 'field_checks.dart';

/// The shortest password that the API takes.
const minPasswordLength = 12;

/// The longest one.
const maxPasswordLength = 128;

/// A new password, typed twice.
class NewPasswordFields extends StatefulWidget {
  /// [name] is the API's name of the field.
  const NewPasswordFields({
    required this.onChanged,
    this.name = 'password',
    this.label,
    super.key,
  });

  /// Called with every letter.
  final ValueChanged<String?> onChanged;

  /// The API's name of the field.
  final String name;

  /// Instead of "New password".
  final String? label;

  @override
  State<NewPasswordFields> createState() => _NewPasswordFieldsState();
}

class _NewPasswordFieldsState extends State<NewPasswordFields> {
  String? _password;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Space.m,
      children: [
        AppTextField(
          name: widget.name,
          label: widget.label ?? l10n.newPasswordLabel,
          hint: l10n.passwordHint,
          onChanged: (value) {
            _password = value;
            widget.onChanged(value);
          },
          checks: [minLength(minPasswordLength), maxLength(maxPasswordLength)],
          isSecret: true,
          autofillHints: const [AutofillHints.newPassword],
        ),
        AppTextField(
          name: 'confirmPassword',
          label: l10n.confirmPasswordLabel,
          onChanged: (_) {},
          checks: [
            (value, l10n) => value != null && value != _password
                ? l10n.passwordsDontMatch
                : null,
          ],
          isSecret: true,
          autofillHints: const [AutofillHints.newPassword],
          isLast: true,
        ),
      ],
    );
  }
}
