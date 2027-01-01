import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/shared/settings/settings_store.dart';

/// Whether the app is light, dark, or as the device.
final themeModeProvider = NotifierProvider<ThemeModeController, ThemeMode>(
  ThemeModeController.new,
);

/// Remembers the user's choice between light and dark (FLUTTER-UI-05).
class ThemeModeController extends Notifier<ThemeMode> {
  @override
  ThemeMode build() {
    final saved = ref.watch(settingsStoreProvider).getString(themeModeKey);
    return ThemeMode.values.asNameMap()[saved] ?? ThemeMode.system;
  }

  /// Changes the look at once, and keeps it for the next start.
  Future<void> choose(ThemeMode mode) async {
    state = mode;
    await ref.read(settingsStoreProvider).setString(themeModeKey, mode.name);
  }
}
