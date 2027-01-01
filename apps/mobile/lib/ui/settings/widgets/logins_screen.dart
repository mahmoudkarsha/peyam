import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/account.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/async_view.dart';
import 'package:mobile/ui/core/ui/dates.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/settings/view_models/logins_view_model.dart';

/// The phones and browsers that the person is signed in on.
class LoginsScreen extends ConsumerWidget {
  /// Opened from the settings.
  const LoginsScreen({super.key});

  /// Says why something didn't work.
  static Future<void> _try(
    BuildContext context,
    Future<void> Function() action,
  ) async {
    final l10n = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await action();
    } on Exception catch (failure) {
      messenger.showSnackBar(
        SnackBar(content: Text(failureText(l10n, failure))),
      );
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    return AppScreen(
      title: l10n.loginsTitle,
      body: AsyncView(
        value: ref.watch(loginsViewModelProvider),
        onRetry: () => ref.invalidate(loginsViewModelProvider),
        builder: (context, logins) => ListView(
          padding: const EdgeInsets.all(Space.m),
          children: [
            for (final login in logins) _LoginCard(login: login),
            if (logins.length > 1)
              Padding(
                padding: const EdgeInsets.only(top: Space.m),
                child: OutlinedButton(
                  onPressed: () => _try(
                    context,
                    ref.read(loginsViewModelProvider.notifier).endOthers,
                  ),
                  child: Text(l10n.signOutOthers, textAlign: TextAlign.center),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _LoginCard extends ConsumerWidget {
  const _LoginCard({required this.login});

  final Login login;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    return Card(
      child: ListTile(
        title: Text(login.device ?? l10n.unknownDevice),
        subtitle: Text(
          login.isThisDevice
              ? l10n.thisDevice
              : l10n.lastUsed(timeAgo(l10n, login.lastUsedAt)),
        ),
        trailing: login.isThisDevice
            ? null
            : IconButton(
                icon: const Icon(Icons.logout),
                tooltip: l10n.signOutDevice,
                onPressed: () => LoginsScreen._try(
                  context,
                  () =>
                      ref.read(loginsViewModelProvider.notifier).end(login.id),
                ),
              ),
      ),
    );
  }
}
