import 'package:shop/l10n/app_localizations.dart';
import 'package:shop/shared/errors/api_error.dart';
import 'package:shop/shared/errors/generated/error_code.dart';

/// What the user reads when a call failed (DES-ERR-08). Never the API's
/// `detail`.
///
/// There is no `_ =>`, so a new code in the catalog doesn't compile until it
/// has a text here.
String errorText(AppLocalizations l10n, ApiError error) => error.hasNoAnswer
    ? l10n.errorNoConnection
    : switch (error.code) {
        ErrorCode.validationFailed => l10n.errorValidationFailed,
        ErrorCode.unauthenticated => l10n.errorUnauthenticated,
        ErrorCode.forbidden => l10n.errorForbidden,
        ErrorCode.notFound => l10n.errorNotFound,
        ErrorCode.concurrentChange => l10n.errorConcurrentChange,
        ErrorCode.rateLimited => l10n.errorRateLimited,
        ErrorCode.overloaded => l10n.errorOverloaded,
        ErrorCode.internalError => l10n.errorInternalError,
        // Here come the project's own codes:
        // ErrorCode.orderNotFound => l10n.errorOrderNotFound,
      };

/// What the user reads under a field: the eight codes that are the same in
/// every project (API-ERR-03).
String fieldErrorText(AppLocalizations l10n, String code) => switch (code) {
  'REQUIRED' => l10n.fieldErrorRequired,
  'TOO_SHORT' => l10n.fieldErrorTooShort,
  'TOO_LONG' => l10n.fieldErrorTooLong,
  'TOO_SMALL' => l10n.fieldErrorTooSmall,
  'TOO_LARGE' => l10n.fieldErrorTooLarge,
  'NOT_ALLOWED' => l10n.fieldErrorNotAllowed,
  'UNKNOWN_FIELD' => l10n.fieldErrorUnknownField,
  _ => l10n.fieldErrorWrongFormat,
};
