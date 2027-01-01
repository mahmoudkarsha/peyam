import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';

/// Asks before the user goes back and loses what they typed.
class LeaveWarning extends StatelessWidget {
  /// Going back is free again as soon as [when] is false.
  const LeaveWarning({required this.when, required this.child, super.key});

  /// Whether something would be lost.
  final bool when;

  /// The screen or form that is left.
  final Widget child;

  @override
  Widget build(BuildContext context) {
    // On the first screen, "back" only puts the app in the background. Nothing
    // is lost there.
    final hasScreenBefore = ModalRoute.of(context)?.canPop ?? false;
    return PopScope(
      canPop: !when || !hasScreenBefore,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        final leave = await _ask(context);
        if (leave && context.mounted) Navigator.of(context).pop();
      },
      child: child,
    );
  }

  Future<bool> _ask(BuildContext context) async {
    final l10n = AppLocalizations.of(context);
    final answer = await showAdaptiveDialog<bool>(
      context: context,
      builder: (context) => AlertDialog.adaptive(
        title: Text(l10n.formLeaveTitle),
        content: Text(l10n.formLeaveText),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(l10n.formStay),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(l10n.formLeave),
          ),
        ],
      ),
    );
    return answer ?? false;
  }
}
