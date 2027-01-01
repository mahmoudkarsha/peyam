import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/push.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/routing/routes.dart';
import 'package:mobile/shared/i18n/languages.dart';
import 'package:mobile/shared/i18n/locale_controller.dart';
import 'package:mobile/ui/core/themes/theme_mode_controller.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/choice_tile.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/settings/view_models/settings_view_model.dart';

/// The account, the language, the theme and the way out.
class SettingsScreen extends ConsumerWidget {
  /// A part of the app's bar.
  const SettingsScreen({super.key});

  Future<void> _signOut(BuildContext context, WidgetRef ref) async {
    final l10n = AppLocalizations.of(context);
    final actions = ref.read(settingsViewModelProvider.notifier);
    final sure = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog.adaptive(
        title: Text(l10n.signOutConfirm),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(l10n.cancelButton),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(l10n.signOut),
          ),
        ],
      ),
    );
    if (sure ?? false) await actions.signOut();
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final me = ref.watch(settingsViewModelProvider);
    final actions = ref.read(settingsViewModelProvider.notifier);
    final push = ref.watch(settingsPushProvider);

    Future<void> setPush(bool on) async {
      final messenger = ScaffoldMessenger.of(context);
      try {
        await actions.setNotifications(on: on);
      } on Exception catch (error) {
        messenger.showSnackBar(
          SnackBar(content: Text(failureText(l10n, error))),
        );
      }
    }

    return AppScreen(
      title: l10n.navSettings,
      body: ListView(
        children: [
          ListTile(
            leading: const Icon(Icons.person_outline),
            title: Text(l10n.accountTitle),
            subtitle: me == null ? null : Text('${me.name}\n${me.email}'),
            onTap: () => context.go(Routes.account),
          ),
          if (me != null)
            ListTile(
              leading: const Icon(Icons.security),
              title: Text(l10n.secondStepCardTitle),
              subtitle: Text(
                me.hasSecondStep ? l10n.secondStepIsOn : l10n.secondStepIsOff,
              ),
              onTap: () => context.go(Routes.secondStepSettings),
            ),
          ListTile(
            leading: const Icon(Icons.devices),
            title: Text(l10n.loginsTitle),
            onTap: () => context.go(Routes.logins),
          ),
          if (me != null && me.canSwitch)
            ListTile(
              leading: const Icon(Icons.apartment),
              title: Text(l10n.switchOrganization),
              subtitle: Text(me.activeOrganization?.name ?? ''),
              onTap: () => context.go(Routes.organizations),
            ),
          const Divider(),
          ChoiceTile(
            icon: Icons.language,
            label: l10n.languageLabel,
            value: ref.watch(localeProvider).languageCode,
            choices: languages,
            onChanged: actions.chooseLanguage,
          ),
          ChoiceTile(
            icon: Icons.brightness_6_outlined,
            label: l10n.themeLabel,
            value: ref.watch(themeModeProvider),
            choices: {
              ThemeMode.system: l10n.themeSystem,
              ThemeMode.light: l10n.themeLight,
              ThemeMode.dark: l10n.themeDark,
            },
            onChanged: ref.read(themeModeProvider.notifier).choose,
          ),
          if (push != PushStatus.unavailable)
            SwitchListTile(
              secondary: const Icon(Icons.notifications_outlined),
              title: Text(l10n.pushTitle),
              subtitle: Text(
                push == PushStatus.denied
                    ? l10n.pushDenied
                    : l10n.pushSwitchHint,
              ),
              value: push == PushStatus.on,
              onChanged: setPush,
            ),
          const Divider(),
          ListTile(
            leading: const Icon(Icons.logout),
            title: Text(l10n.signOut),
            onTap: () => _signOut(context, ref),
          ),
        ],
      ),
    );
  }
}
