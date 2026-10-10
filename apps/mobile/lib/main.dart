import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app.dart';
import 'core/config.dart';
import 'push/push_service.dart';
import 'state/session.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final config = await AppConfig.load();
  final container = ProviderContainer(overrides: [configProvider.overrideWithValue(config)]);
  final push = PushService(container);
  await push.init();
  runApp(UncontrolledProviderScope(
    container: ProviderContainer(parent: container, overrides: [pushServiceProvider.overrideWithValue(push)]),
    child: const MessengerApp(),
  ));
}
