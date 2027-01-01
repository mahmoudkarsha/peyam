import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';

import 'app_form.dart';
import 'field_checks.dart';

/// A text or number in an [AppForm]: label, input, hint and error, also
/// connected for screen readers.
class AppTextField extends StatefulWidget {
  /// Personal data also has [autofillHints], and everything but plain text a
  /// [keyboardType].
  const AppTextField({
    required this.name,
    required this.label,
    required this.onChanged,
    this.initialValue,
    this.hint,
    this.isRequired = true,
    this.checks = const [],
    this.keyboardType,
    this.autofillHints,
    this.isSecret = false,
    this.lines = 1,
    this.isLast = false,
    super.key,
  });

  /// The API's name of the field.
  final String name;

  /// What belongs here. "(optional)" is added when the field isn't required.
  final String label;

  /// The text at first.
  final String? initialValue;

  /// Called with every letter, without spaces around the text; null when the
  /// field is empty.
  final ValueChanged<String?> onChanged;

  /// What the user has to know before typing, such as "From 1 to 50".
  final String? hint;

  /// Whether the field may not stay empty.
  final bool isRequired;

  /// What else must be true, such as `maxLength(200)`.
  final List<FieldCheck<String>> checks;

  /// Which keyboard opens, such as [TextInputType.emailAddress].
  final TextInputType? keyboardType;

  /// What the phone or the password manager may fill in:
  /// `[AutofillHints.email]`.
  final List<String>? autofillHints;

  /// A password: hidden, never corrected, and kept exactly as it was typed.
  final bool isSecret;

  /// How many lines are visible. With more than one, the keyboard has "new
  /// line" instead of "next".
  final int lines;

  /// The last field: the keyboard's button sends the form instead of going to
  /// the next field.
  final bool isLast;

  @override
  State<AppTextField> createState() => _AppTextFieldState();
}

class _AppTextFieldState extends State<AppTextField> {
  late final _text = TextEditingController(text: widget.initialValue);

  String? _valueOf(String typed) {
    final text = widget.isSecret ? typed : typed.trim();
    return text.isEmpty ? null : text;
  }

  TextInputAction get _action => switch (widget) {
    AppTextField(lines: > 1) => TextInputAction.newline,
    AppTextField(isLast: true) => TextInputAction.done,
    _ => TextInputAction.next,
  };

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AppFormField<String>(
    name: widget.name,
    initialValue: _valueOf(widget.initialValue ?? ''),
    isRequired: widget.isRequired,
    checks: widget.checks,
    onChanged: widget.onChanged,
    builder: (context, field) => TextField(
      controller: _text,
      focusNode: field.focusNode,
      onChanged: (typed) => field.change(_valueOf(typed)),
      onSubmitted: widget.isLast ? (_) => field.submitForm() : null,
      textInputAction: _action,
      keyboardType:
          widget.keyboardType ??
          (widget.lines > 1 ? TextInputType.multiline : null),
      autofillHints: widget.autofillHints,
      obscureText: widget.isSecret,
      autocorrect: !widget.isSecret && widget.keyboardType == null,
      enableSuggestions: !widget.isSecret,
      minLines: widget.lines,
      maxLines: widget.lines,
      decoration: InputDecoration(
        labelText: widget.isRequired
            ? widget.label
            : AppLocalizations.of(context).formOptional(widget.label),
        alignLabelWithHint: true,
        helperText: widget.hint,
        // Material hides the hint when there is an error, just when it helps.
        errorText: switch ((field.errorText, widget.hint)) {
          (final error?, final hint?) => '$error\n$hint',
          (final error, _) => error,
        },
      ),
    ),
  );
}
