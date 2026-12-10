import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_callkit_incoming/flutter_callkit_incoming.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:just_audio/just_audio.dart';

import 'core/i18n.dart';
import 'core/models.dart';
import 'push/push_service.dart';
import 'state/calls.dart';
import 'state/chat.dart';
import 'state/session.dart';
import 'state/theme_mode.dart';
import 'ui/auth_screens.dart';
import 'ui/call_screen.dart';
import 'ui/chat_screen.dart';
import 'ui/conversation_screens.dart';
import 'ui/home_screen.dart';
import 'ui/theme.dart';

final pushServiceProvider = Provider<PushService>((ref) => throw UnimplementedError());

/// Refreshes go_router when the session changes.
class _SessionListenable extends ChangeNotifier {
  _SessionListenable(Ref ref) {
    ref.listen(sessionProvider.select((s) => (s.status, s.me?.active?.id)), (_, _) => notifyListeners());
  }
}

final routerProvider = Provider<GoRouter>((ref) {
  final refresh = _SessionListenable(ref);
  return GoRouter(
    refreshListenable: refresh,
    redirect: (context, state) {
      final s = ref.read(sessionProvider);
      final loc = state.matchedLocation;
      const public = {'/login', '/forgot', '/invite', '/server'};
      switch (s.status) {
        case SessionStatus.loading:
          return loc == '/splash' ? null : '/splash';
        case SessionStatus.needsServer:
          return loc == '/server' ? null : '/server';
        case SessionStatus.anonymous:
          return public.contains(loc) && loc != '/server' ? null : '/login';
        case SessionStatus.authenticated:
          if (s.me?.active == null) return loc == '/no-org' || loc == '/invite' ? null : '/no-org';
          if (public.contains(loc) || loc == '/splash' || loc == '/no-org') return '/';
          return null;
      }
    },
    routes: [
      GoRoute(path: '/splash', builder: (_, _) => const SplashScreen()),
      GoRoute(path: '/server', builder: (_, _) => const ServerScreen()),
      GoRoute(path: '/login', builder: (_, _) => const LoginScreen()),
      GoRoute(path: '/forgot', builder: (_, _) => const ForgotPasswordScreen()),
      GoRoute(path: '/invite', builder: (_, s) => InviteScreen(initialLink: s.uri.queryParameters['link'])),
      GoRoute(path: '/no-org', builder: (_, _) => const NoOrgScreen()),
      GoRoute(path: '/', builder: (_, _) => const HomeScreen()),
      GoRoute(path: '/chat/:id', builder: (_, s) => ChatScreen(conversationId: s.pathParameters['id']!)),
      GoRoute(path: '/chat/:id/info', builder: (_, s) => ConversationInfoScreen(conversationId: s.pathParameters['id']!)),
      GoRoute(path: '/new/:type', builder: (_, s) => NewGroupScreen(type: s.pathParameters['type'] == 'channel' ? 'channel' : 'group')),
      GoRoute(
        path: '/profile',
        builder: (context, _) => Consumer(
          builder: (_, ref, _) => ProfileScreen(onSignOut: () => ref.read(pushServiceProvider).unregisterDevice()),
        ),
      ),
    ],
  );
});

class MessengerApp extends ConsumerStatefulWidget {
  const MessengerApp({super.key});
  @override
  ConsumerState<MessengerApp> createState() => _MessengerAppState();
}

class _MessengerAppState extends ConsumerState<MessengerApp> {
  final _player = AudioPlayer();
  final _messenger = GlobalKey<ScaffoldMessengerState>();
  final List<StreamSubscription<dynamic>> _subs = [];

  @override
  void initState() {
    super.initState();
    final push = ref.read(pushServiceProvider);
    _subs.add(push.openConversation.stream.listen((id) => ref.read(routerProvider).push('/chat/$id')));
    _subs.add(push.acceptedCall.stream.listen((data) => ref.read(callProvider.notifier).acceptFromPush(data)));
    _subs.add(push.openRecordingNotice.stream.listen(_onRecordingNoticePush));
    final chat = ref.read(chatProvider.notifier);
    _subs.add(chat.uiEvents.stream.listen(_onUiEvent));
    _subs.add(ref.read(callProvider.notifier).ended.stream.listen(_onCallEnded));
  }

  @override
  void dispose() {
    for (final s in _subs) {
      s.cancel();
    }
    _player.dispose();
    super.dispose();
  }

  Future<void> _play(String sound, {bool loop = false}) async {
    try {
      await _player.setAsset('assets/sounds/$sound.mp3');
      await _player.setLoopMode(loop ? LoopMode.one : LoopMode.off);
      unawaited(_player.play());
    } catch (_) {}
  }

  void _onUiEvent((String, Map<String, dynamic>) e) {
    final t = ref.read(tProvider);
    switch (e.$1) {
      case 'message':
        _play('incoming');
      case 'poke':
        final name = ref.read(chatProvider).members[e.$2['fromUserId']]?.name ?? '';
        _play('poke');
        _messenger.currentState?.showSnackBar(SnackBar(content: Text(t('chat.pokedBy', {'name': name}))));
    }
  }

  void _onCallEnded(CallEnd end) {
    final t = ref.read(tProvider);
    unawaited(_player.stop());
    unawaited(FlutterCallkitIncoming.endAllCalls());
    if (end.reason == 'ended') return;
    final text = end.error != null ? errorText(end.error!, t) : t('call.ended.${end.reason}', {'default': t('call.failed')});
    _messenger.currentState?.showSnackBar(SnackBar(content: Text(text)));
  }

  /// Tapped the recording-notice push: the server's `GET /me` says whether it still needs
  /// acknowledging; offline, the push payload is shown.
  Future<void> _onRecordingNoticePush(Map<String, dynamic> data) async {
    final session = ref.read(sessionProvider);
    if (session.status != SessionStatus.authenticated) return;
    try {
      await ref.read(sessionProvider.notifier).reload();
    } catch (_) {
      final n = RecordingNotice.fromJson(data);
      if (n != null && data['orgId']?.toString() == session.me?.active?.id) ref.read(recordingNoticeProvider.notifier).show(n);
    }
  }

  @override
  Widget build(BuildContext context) {
    final router = ref.watch(routerProvider);
    final code = ref.watch(sessionProvider.select((s) => s.translations?.code ?? 'ku'));

    // Ring / ringback sounds follow the call state; register for push after sign-in.
    ref.listen(callProvider.select((c) => c.status), (prev, next) {
      if (next == CallStatus.incoming) _play('ring', loop: true);
      if (next == CallStatus.outgoing) _play('ringback', loop: true);
      if (next == CallStatus.connecting || next == CallStatus.active || next == CallStatus.prejoin || next == CallStatus.idle) {
        unawaited(_player.stop());
      }
    });
    ref.listen(sessionProvider.select((s) => s.status), (prev, next) {
      if (next == SessionStatus.authenticated && prev != next) unawaited(ref.read(pushServiceProvider).registerDevice());
    });

    return MaterialApp.router(
      title: 'Messenger',
      debugShowCheckedModeBanner: false,
      scaffoldMessengerKey: _messenger,
      theme: buildTheme(Brightness.light),
      darkTheme: buildTheme(Brightness.dark),
      themeMode: ref.watch(themeModeProvider),
      locale: Locale(code),
      supportedLocales: [for (final l in supportedLocales) Locale(l.code)],
      localizationsDelegates: localizationDelegates,
      routerConfig: router,
      builder: (context, child) => Directionality(
        textDirection: isRtl(code) ? TextDirection.rtl : TextDirection.ltr,
        child: Stack(children: [
          child ?? const SizedBox.shrink(),
          const Positioned.fill(child: RecordingNoticeLayer()),
          const Positioned.fill(child: CallOverlay()),
        ]),
      ),
    );
  }
}
