import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/push.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/notifications/view_models/notifications_view_model.dart';

/// Asks once, above the screens, whether the person wants notifications.
/// Nothing is registered before they say yes.
class NotificationPrompt extends ConsumerWidget {
  /// Above [child].
  const NotificationPrompt({required this.child, super.key});

  /// The screens.
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final asks = ref.watch(notificationsViewModelProvider) == PushStatus.ask;
    final actions = ref.read(notificationsViewModelProvider.notifier);

    Future<void> enable() async {
      final messenger = ScaffoldMessenger.of(context);
      try {
        await actions.enable();
      } on Exception catch (error) {
        messenger.showSnackBar(
          SnackBar(content: Text(failureText(l10n, error))),
        );
      }
    }

    return Column(
      children: [
        if (asks)
          Material(
            color: context.colors.secondaryContainer,
            child: SafeArea(
              bottom: false,
              child: ConstrainedBox(
                // Large text scrolls instead of pushing the screens away.
                constraints: BoxConstraints(
                  maxHeight: MediaQuery.sizeOf(context).height * 0.4,
                ),
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(Space.m),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: Space.s,
                    children: [
                      Semantics(
                        header: true,
                        child: Text(
                          l10n.pushAskTitle,
                          style: context.texts.titleMedium,
                        ),
                      ),
                      Text(l10n.pushAskBody),
                      Wrap(
                        alignment: WrapAlignment.end,
                        spacing: Space.s,
                        children: [
                          TextButton(
                            onPressed: actions.later,
                            child: Text(l10n.pushLater),
                          ),
                          FilledButton(
                            onPressed: enable,
                            child: Text(l10n.pushAllow),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        Expanded(
          key: const ValueKey('screens'),
          child: MediaQuery.removePadding(
            context: context,
            removeTop: asks,
            child: child,
          ),
        ),
      ],
    );
  }
}
