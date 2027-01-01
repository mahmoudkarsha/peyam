import 'package:flutter_riverpod/flutter_riverpod.dart';

/// What is built into the app from `config/<environment>.json` (DEP-APK-03).
class Env {
  /// Only tests make one by hand.
  const Env({
    required this.apiUrl,
    required this.webUrl,
    required this.platformName,
  });

  /// The values of this build.
  const Env.fromBuild()
    : apiUrl = const String.fromEnvironment(
        'API_URL',
        defaultValue: 'http://10.0.2.2:3000',
      ),
      webUrl = const String.fromEnvironment(
        'WEB_URL',
        defaultValue: 'http://localhost:5173',
      ),
      platformName = const String.fromEnvironment(
        'PLATFORM_NAME',
        defaultValue: 'App',
      );

  /// The address of the API.
  final String apiUrl;

  /// The address of the web app: links in emails lead there.
  final String webUrl;

  /// What the platform is called.
  final String platformName;
}

/// The build's settings. Tests override it.
final envProvider = Provider<Env>((ref) => const Env.fromBuild());
