import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';

/// Stands in the middle of a screen when there is no content: an icon, one
/// sentence and a button.
class MessageView extends StatelessWidget {
  /// For "nothing here yet" and "nothing found", with an [action] that helps.
  const MessageView({
    required this.icon,
    required this.text,
    this.action,
    super.key,
  });

  /// Something that belongs here is not there, or not any more.
  factory MessageView.notFound(BuildContext context) => MessageView(
    icon: Icons.search_off,
    text: AppLocalizations.of(context).screenNotFound,
  );

  /// The content couldn't be loaded.
  factory MessageView.loadFailed(
    BuildContext context, {
    required VoidCallback onRetry,
  }) {
    final l10n = AppLocalizations.of(context);
    return MessageView(
      icon: Icons.cloud_off,
      text: l10n.screenLoadFailed,
      action: FilledButton(
        onPressed: onRetry,
        child: Text(l10n.screenTryAgain),
      ),
    );
  }

  /// The API has too much to do, and is asked again in a moment.
  factory MessageView.overloaded(
    BuildContext context, {
    required VoidCallback onRetry,
  }) {
    final l10n = AppLocalizations.of(context);
    return MessageView(
      icon: Icons.hourglass_empty,
      text: l10n.errorOverloaded,
      action: FilledButton(
        onPressed: onRetry,
        child: Text(l10n.screenTryAgain),
      ),
    );
  }

  /// Only decoration: the text says the same.
  final IconData icon;

  /// What happened, or what belongs here: "No orders yet".
  final String text;

  /// What the user can do about it.
  final Widget? action;

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(Space.xl),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        spacing: Space.m,
        children: [
          Icon(icon, size: 48, color: context.colors.onSurfaceVariant),
          Semantics(
            liveRegion: true,
            child: Text(
              text,
              style: context.texts.bodyLarge,
              textAlign: TextAlign.center,
            ),
          ),
          ?action,
        ],
      ),
    ),
  );
}

/// Turns while something loads.
class LoadingView extends StatelessWidget {
  /// For a whole screen, or a part of it.
  const LoadingView({super.key});

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(Space.m),
      child: CircularProgressIndicator.adaptive(
        semanticsLabel: AppLocalizations.of(context).screenLoading,
      ),
    ),
  );
}
