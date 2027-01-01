import 'package:mobile/l10n/generated/app_localizations.dart';

/// Why the server ended the login, in words; null for a reason that has none.
String? signedOutText(AppLocalizations l10n, String? reason) =>
    switch (reason) {
      'SIGNED_OUT' => l10n.signedOutPlain,
      'SIGNED_IN_ELSEWHERE' => l10n.signedOutElsewhere,
      'SIGNED_OUT_BY_ADMIN' => l10n.signedOutByAdmin,
      'ACCOUNT_BLOCKED' => l10n.signedOutBlocked,
      'MEMBERSHIP_ENDED' => l10n.signedOutMembership,
      _ => null,
    };
