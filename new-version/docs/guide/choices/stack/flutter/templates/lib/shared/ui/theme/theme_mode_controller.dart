import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

const _key = 'themeMode';

/// The small settings that stay on the device. Opened in `main()`, before the
/// first frame.
final settingsStoreProvider = Provider<SharedPreferencesWithCache>(
  (ref) => throw StateError('main() must override settingsStoreProvider'),
);

/// Opens the store for [settingsStoreProvider].
Future<SharedPreferencesWithCache> openSettingsStore() =>
    SharedPreferencesWithCache.create(
      cacheOptions: const SharedPreferencesWithCacheOptions(allowList: {_key}),
    );

/// Whether the app is light, dark, or as the device.
final themeModeProvider = NotifierProvider<ThemeModeController, ThemeMode>(
  ThemeModeController.new,
);

/// Remembers the user's choice between light and dark (FLUTTER-UI-05).
class ThemeModeController extends Notifier<ThemeMode> {
  @override
  ThemeMode build() {
    final saved = ref.watch(settingsStoreProvider).getString(_key);
    return ThemeMode.values.asNameMap()[saved] ?? ThemeMode.system;
  }

  /// Changes the look at once, and keeps it for the next start.
  Future<void> choose(ThemeMode mode) async {
    state = mode;
    await ref.read(settingsStoreProvider).setString(_key, mode.name);
  }
}
