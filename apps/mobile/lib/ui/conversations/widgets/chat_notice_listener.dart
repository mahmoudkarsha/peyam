import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/conversations/view_models/conversations_view_model.dart';

/// Says a poke or a refused file at the bottom, on whatever screen is open.
class ChatNoticeListener extends ConsumerWidget {
  /// Around the screens of a signed-in person.
  const ChatNoticeListener({required this.child, super.key});

  /// The screens.
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.listen(chatNoticeProvider, (_, next) {
      final notice = next.value;
      if (notice == null) return;
      final l10n = AppLocalizations.of(context);
      final text = switch (notice) {
        Poked(:final person) => l10n.pokedBy(person.name),
        FileRefused() => l10n.fileRefused,
      };
      if (notice is Poked) unawaited(HapticFeedback.vibrate());
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
    });
    return child;
  }
}
