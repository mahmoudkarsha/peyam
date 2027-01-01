import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/app_localizations.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/message_view.dart';

/// The place of the chats. It has no content yet.
class ChatsScreen extends StatelessWidget {
  /// A part of the app's bar.
  const ChatsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AppScreen(
      title: l10n.navChats,
      body: Center(
        child: SingleChildScrollView(
          child: MessageView(
            icon: Icons.chat_bubble_outline,
            text: l10n.chatsEmpty,
          ),
        ),
      ),
    );
  }
}
