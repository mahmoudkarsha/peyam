import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shop/l10n/app_localizations.dart';
import 'package:shop/shared/ui/theme/app_sizes.dart';

/// What stays while the screens change: a bar at the bottom of a phone, a rail
/// at the side of a wide window.
class AppLayout extends StatelessWidget {
  /// [shell] comes from the router's `StatefulShellRoute`. It shows the screen
  /// of the chosen part.
  const AppLayout({required this.shell, super.key});

  /// The parts of the app. Each keeps its own open screens.
  final StatefulNavigationShell shell;

  /// Opens a part where the user left it. The part that is open goes back to
  /// its first screen.
  void _open(int index) =>
      shell.goBranch(index, initialLocation: index == shell.currentIndex);

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    // In the order of the router's branches.
    final parts = [
      (icon: Icons.receipt_long_outlined, label: l10n.ordersTitle),
      (icon: Icons.settings_outlined, label: l10n.settingsTitle),
    ];
    if (MediaQuery.sizeOf(context).width >= Sizes.wideWindow) {
      return Scaffold(
        body: Row(
          children: [
            SafeArea(
              right: false,
              child: NavigationRail(
                selectedIndex: shell.currentIndex,
                onDestinationSelected: _open,
                labelType: NavigationRailLabelType.all,
                scrollable: true,
                destinations: [
                  for (final (:icon, :label) in parts)
                    NavigationRailDestination(
                      icon: Icon(icon),
                      label: Text(label),
                    ),
                ],
              ),
            ),
            const VerticalDivider(width: 1),
            Expanded(child: shell),
          ],
        ),
      );
    }
    return Scaffold(
      body: shell,
      bottomNavigationBar: NavigationBar(
        selectedIndex: shell.currentIndex,
        onDestinationSelected: _open,
        destinations: [
          for (final (:icon, :label) in parts)
            NavigationDestination(icon: Icon(icon), label: label),
        ],
      ),
    );
  }
}
