import 'package:mobile/l10n/generated/app_localizations.dart';

/// Looks at what is in a field, and returns the text of what is wrong, or null.
///
/// [value] is null when the field is empty. Only `isRequired` of the field
/// complains about that.
typedef FieldCheck<T> = String? Function(T? value, AppLocalizations l10n);

/// At most [limit] characters.
FieldCheck<String> maxLength(int limit) =>
    (text, l10n) => (text?.length ?? 0) > limit ? l10n.fieldErrorTooLong : null;

/// At least [limit] characters.
FieldCheck<String> minLength(int limit) =>
    (text, l10n) =>
        text != null && text.length < limit ? l10n.fieldErrorTooShort : null;

/// A whole number from [min] to [max].
FieldCheck<String> wholeNumber({required int min, required int max}) =>
    (text, l10n) {
      if (text == null) return null;
      return switch (int.tryParse(text)) {
        null => l10n.fieldErrorWrongFormat,
        final number when number < min => l10n.fieldErrorTooSmall,
        final number when number > max => l10n.fieldErrorTooLarge,
        _ => null,
      };
    };

/// Something like an email address. Whether it exists, only the API finds out.
String? emailFormat(String? text, AppLocalizations l10n) =>
    text == null || RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(text)
    ? null
    : l10n.fieldErrorWrongFormat;
