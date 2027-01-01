import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/app_localizations.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/message_view.dart';

/// The place of the calls. It has no content yet.
class CallsScreen extends StatelessWidget {
  /// A part of the app's bar.
  const CallsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AppScreen(
      title: l10n.navCalls,
      body: Center(
        child: SingleChildScrollView(
          child: MessageView(icon: Icons.call_outlined, text: l10n.callsEmpty),
        ),
      ),
    );
  }
}
