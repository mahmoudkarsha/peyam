import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';

/// Says that something went wrong, in place. Screen readers say it as soon as
/// it appears.
class ErrorBox extends StatelessWidget {
  /// With [onRetry] it has a button "Try again".
  const ErrorBox(this.text, {this.onRetry, super.key});

  /// The translated message.
  final String text;

  /// Does it once more.
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) => Semantics(
    liveRegion: true,
    container: true,
    child: Material(
      color: context.colors.errorContainer,
      borderRadius: BorderRadius.circular(Sizes.corner),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: Space.m,
          vertical: Space.s,
        ),
        child: Row(
          spacing: Space.s,
          children: [
            Icon(Icons.error_outline, color: context.colors.onErrorContainer),
            Expanded(
              child: Text(
                text,
                style: context.texts.bodyMedium?.copyWith(
                  color: context.colors.onErrorContainer,
                ),
              ),
            ),
            if (onRetry != null)
              TextButton(
                onPressed: onRetry,
                style: TextButton.styleFrom(
                  foregroundColor: context.colors.onErrorContainer,
                ),
                child: Text(AppLocalizations.of(context).screenTryAgain),
              ),
          ],
        ),
      ),
    ),
  );
}
