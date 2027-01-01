import 'package:cupertino_ui/cupertino_ui.dart';
import 'package:flutter/foundation.dart';
import 'package:intl/intl.dart' as intl;
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';

/// Flutter has no texts of its own widgets for Kurmanji (`ku`). Solved here,
/// once: the English ones, with what people see replaced from our own texts.
/// Both delegates stand before `GlobalMaterialLocalizations.delegates`.
const kurdishDelegates = <LocalizationsDelegate<dynamic>>[
  _MaterialDelegate(),
  _CupertinoDelegate(),
];

bool _isKurdish(Locale locale) => locale.languageCode == 'ku';

class _MaterialDelegate extends LocalizationsDelegate<MaterialLocalizations> {
  const _MaterialDelegate();

  @override
  bool isSupported(Locale locale) => _isKurdish(locale);

  @override
  Future<MaterialLocalizations> load(Locale locale) async {
    // Also loads the date data that the English formats below need.
    await GlobalMaterialLocalizations.delegate.load(const Locale('en'));
    return _KurdishMaterial(lookupAppLocalizations(const Locale('ku')));
  }

  @override
  bool shouldReload(_MaterialDelegate old) => false;
}

class _KurdishMaterial extends MaterialLocalizationEn {
  _KurdishMaterial(this._l10n)
    : super(
        fullYearFormat: intl.DateFormat.y('en_US'),
        compactDateFormat: intl.DateFormat.yMd('en_US'),
        shortDateFormat: intl.DateFormat.yMMMd('en_US'),
        mediumDateFormat: intl.DateFormat.MMMEd('en_US'),
        longDateFormat: intl.DateFormat.yMMMMEEEEd('en_US'),
        yearMonthFormat: intl.DateFormat.yMMMM('en_US'),
        shortMonthDayFormat: intl.DateFormat.MMMd('en_US'),
        decimalFormat: intl.NumberFormat('#,##0.###', 'en_US'),
        twoDigitZeroPaddedFormat: intl.NumberFormat('00', 'en_US'),
      );

  final AppLocalizations _l10n;

  @override
  String get backButtonTooltip => _l10n.backButton;
  @override
  String get closeButtonTooltip => _l10n.closeButton;
  @override
  String get cancelButtonLabel => _l10n.cancelButton;
  @override
  String get okButtonLabel => _l10n.okButton;
  @override
  String get copyButtonLabel => _l10n.copyButton;
  @override
  String get cutButtonLabel => _l10n.cutButton;
  @override
  String get pasteButtonLabel => _l10n.pasteButton;
  @override
  String get selectAllButtonLabel => _l10n.selectAllButton;
  @override
  String get showMenuTooltip => _l10n.menuButton;
  @override
  String get popupMenuLabel => _l10n.menuButton;
  @override
  String get modalBarrierDismissLabel => _l10n.closeButton;
}

class _CupertinoDelegate extends LocalizationsDelegate<CupertinoLocalizations> {
  const _CupertinoDelegate();

  @override
  bool isSupported(Locale locale) => _isKurdish(locale);

  @override
  Future<CupertinoLocalizations> load(Locale locale) => SynchronousFuture(
    _KurdishCupertino(lookupAppLocalizations(const Locale('ku'))),
  );

  @override
  bool shouldReload(_CupertinoDelegate old) => false;
}

class _KurdishCupertino extends DefaultCupertinoLocalizations {
  const _KurdishCupertino(this._l10n);

  final AppLocalizations _l10n;

  @override
  String get copyButtonLabel => _l10n.copyButton;
  @override
  String get cutButtonLabel => _l10n.cutButton;
  @override
  String get pasteButtonLabel => _l10n.pasteButton;
  @override
  String get selectAllButtonLabel => _l10n.selectAllButton;
  @override
  String get modalBarrierDismissLabel => _l10n.closeButton;
}
