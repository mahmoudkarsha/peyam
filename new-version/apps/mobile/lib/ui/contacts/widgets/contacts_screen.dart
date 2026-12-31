import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/app_localizations.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/message_view.dart';

/// The place of the contacts. It has no content yet.
class ContactsScreen extends StatelessWidget {
  /// A part of the app's bar.
  const ContactsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AppScreen(
      title: l10n.navContacts,
      body: Center(
        child: SingleChildScrollView(
          child: MessageView(
            icon: Icons.contacts_outlined,
            text: l10n.contactsEmpty,
          ),
        ),
      ),
    );
  }
}
