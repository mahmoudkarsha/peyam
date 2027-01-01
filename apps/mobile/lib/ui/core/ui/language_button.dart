import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/shared/i18n/languages.dart';
import 'package:mobile/shared/i18n/locale_controller.dart';

/// Chooses the language before anybody is signed in.
class LanguageButton extends ConsumerWidget {
  /// For the bar of the screens outside the app.
  const LanguageButton({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => PopupMenuButton<String>(
    icon: const Icon(Icons.language),
    tooltip: AppLocalizations.of(context).languageLabel,
    initialValue: ref.watch(localeProvider).languageCode,
    onSelected: (code) => ref.read(localeProvider.notifier).choose(code),
    itemBuilder: (context) => [
      for (final MapEntry(:key, :value) in languages.entries)
        PopupMenuItem(value: key, child: Text(value)),
    ],
  );
}
