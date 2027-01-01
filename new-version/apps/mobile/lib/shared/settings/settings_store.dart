import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// The choice between light and dark.
const themeModeKey = 'themeMode';

/// The chosen language; missing while the phone's language decides.
const languageKey = 'language';

/// How fast voice notes play.
const voiceSpeedKey = 'voiceSpeed';

/// The small settings that stay on the device. Opened in `main()`, before the
/// first frame.
final settingsStoreProvider = Provider<SharedPreferencesWithCache>(
  (ref) => throw StateError('main() must override settingsStoreProvider'),
);

/// Opens the store for [settingsStoreProvider].
Future<SharedPreferencesWithCache> openSettingsStore() =>
    SharedPreferencesWithCache.create(
      cacheOptions: const SharedPreferencesWithCacheOptions(
        allowList: {themeModeKey, languageKey, voiceSpeedKey},
      ),
    );
