import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/dates.dart';
import 'package:mobile/ui/core/ui/read_only_scope.dart';

/// Stands above the parts of the app while the organization is read-only, and
/// for owners in the days before.
class PlanNotice extends StatelessWidget {
  /// Around the app's bar and its parts.
  const PlanNotice({required this.child, super.key});

  /// What stands below.
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final state = ReadOnlyScope.stateOf(context);
    final text = state.isReadOnly
        ? l10n.readOnlyNotice
        : state.isEnding
        ? l10n.planReminder(
            formatDate(l10n, state.paidUntil!.toLocal()),
            formatDate(l10n, state.readOnlyFrom!.toLocal()),
          )
        : null;
    // Always the same tree, so that the parts keep what is open.
    return Column(
      children: [
        if (text == null)
          const SizedBox.shrink()
        else
          Material(
            color: context.colors.errorContainer,
            child: SafeArea(
              bottom: false,
              child: ConstrainedBox(
                // Large texts scroll instead of pushing the app away.
                constraints: BoxConstraints(
                  maxHeight: MediaQuery.sizeOf(context).height / 4,
                ),
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(Space.s),
                  child: Semantics(
                    liveRegion: true,
                    container: true,
                    child: Row(
                      spacing: Space.s,
                      children: [
                        Icon(
                          state.isReadOnly
                              ? Icons.lock_outline
                              : Icons.event_outlined,
                          color: context.colors.onErrorContainer,
                        ),
                        Expanded(
                          child: Text(
                            text,
                            style: context.texts.bodyMedium?.copyWith(
                              color: context.colors.onErrorContainer,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        Expanded(
          child: MediaQuery.removePadding(
            context: context,
            removeTop: text != null,
            child: child,
          ),
        ),
      ],
    );
  }
}
