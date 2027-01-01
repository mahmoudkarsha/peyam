import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';

import 'app_screen.dart';
import 'message_view.dart';

/// An address that the app doesn't have.
class NotFoundScreen extends StatelessWidget {
  /// [home] is where the button leads.
  const NotFoundScreen({required this.home, super.key});

  /// The start of the app.
  final String home;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AppScreen(
      title: l10n.screenNotFound,
      body: MessageView(
        icon: Icons.search_off,
        text: l10n.screenNotFound,
        action: FilledButton(
          onPressed: () => context.go(home),
          child: Text(l10n.backButton),
        ),
      ),
    );
  }
}
