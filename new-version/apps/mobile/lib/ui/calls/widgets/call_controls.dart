import 'package:material_ui/material_ui.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';

/// A large round button of a call with its word under it. A screen reader hears
/// it as one button.
class CallButton extends StatelessWidget {
  /// [toggled] for a switch; [isDanger] for hanging up.
  const CallButton({
    required this.icon,
    required this.label,
    required this.onPressed,
    this.toggled,
    this.isDanger = false,
    this.isGo = false,
    super.key,
  });

  /// The icon.
  final IconData icon;

  /// What it does.
  final String label;

  /// What happens.
  final VoidCallback onPressed;

  /// Whether the switch is on.
  final bool? toggled;

  /// Red.
  final bool isDanger;

  /// Green, for answering.
  final bool isGo;

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;
    final (background, foreground) = isDanger
        ? (colors.error, colors.onError)
        : isGo
        ? (context.statusColors.success, colors.surface)
        : toggled ?? false
        ? (colors.onSurface, colors.surface)
        : (colors.surfaceContainerHighest, colors.onSurface);
    return Semantics(
      container: true,
      button: true,
      toggled: toggled,
      label: label,
      onTap: onPressed,
      excludeSemantics: true,
      child: SizedBox(
        width: 96,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          spacing: Space.xs,
          children: [
            IconButton.filled(
              iconSize: 28,
              style: IconButton.styleFrom(
                minimumSize: const Size.square(64),
                backgroundColor: background,
                foregroundColor: foreground,
              ),
              icon: Icon(icon),
              onPressed: onPressed,
            ),
            Text(
              label,
              textAlign: TextAlign.center,
              style: context.texts.bodySmall,
            ),
          ],
        ),
      ),
    );
  }
}
