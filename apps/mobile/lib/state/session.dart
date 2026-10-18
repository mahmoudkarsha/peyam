import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/api.dart';
import '../core/config.dart';
import '../core/i18n.dart';
import '../core/models.dart';

/// Overridden in main() with the loaded configuration.
final configProvider = Provider<AppConfig>((ref) => throw UnimplementedError());

enum SessionStatus { loading, needsServer, anonymous, authenticated }

class SessionState {
  const SessionState({required this.status, this.me, this.api, this.logoutReason, this.translations});
  final SessionStatus status;
  final Me? me;
  final Api? api;
  final String? logoutReason;
  final Translations? translations;

  SessionState copyWith({SessionStatus? status, Me? me, Api? api, String? logoutReason, Translations? translations, bool clearMe = false}) =>
      SessionState(
        status: status ?? this.status,
        me: clearMe ? null : (me ?? this.me),
        api: api ?? this.api,
        logoutReason: logoutReason,
        translations: translations ?? this.translations,
      );
}

/// Authentication + current user. Mobile uses Better Auth bearer tokens stored in the
/// platform keystore (flutter_secure_storage).
class SessionController extends Notifier<SessionState> {
  AppConfig get _config => ref.read(configProvider);

  @override
  SessionState build() {
    unawaited(_init());
    return const SessionState(status: SessionStatus.loading);
  }

  Future<void> _init() async {
    final translations = await Translations.load(_config.locale ?? 'ku');
    state = state.copyWith(translations: translations);
    final url = _config.serverUrl;
    if (url == null) {
      state = state.copyWith(status: SessionStatus.needsServer);
      return;
    }
    _buildApi(url);
    if (await _config.readToken() == null) {
      state = state.copyWith(status: SessionStatus.anonymous);
      return;
    }
    await reload();
  }

  void _buildApi(String url) {
    state = state.copyWith(
      api: Api(
        baseUrl: url,
        token: _config.readToken,
        onToken: _config.writeToken,
        onUnauthorized: () {
          if (state.status == SessionStatus.authenticated) unawaited(forceLogout('revoked'));
        },
      ),
    );
  }

  Api get api => state.api!;

  /// Validates the server by calling its health endpoint, then stores it.
  Future<void> setServer(String input) async {
    final url = normalizeServerUrl(input);
    final probe = Api(baseUrl: url, token: () async => null, onToken: (_) async {}, onUnauthorized: () {});
    await probe.get<dynamic>('/health/live');
    await _config.setServerUrl(url);
    await _config.clearToken();
    _buildApi(url);
    state = state.copyWith(status: SessionStatus.anonymous, clearMe: true);
  }

  void changeServer() => state = state.copyWith(status: SessionStatus.needsServer, clearMe: true);

  Future<void> reload() async {
    try {
      final data = await api.get<Map<String, dynamic>>('/me');
      final me = Me.fromJson(data);
      state = state.copyWith(status: SessionStatus.authenticated, me: me);
    } on ApiException catch (e) {
      if (e.status == 401) {
        await _config.clearToken();
        state = state.copyWith(status: SessionStatus.anonymous, clearMe: true);
      } else if (state.status == SessionStatus.loading) {
        // Offline at startup: keep the token, show sign-in with an error on retry.
        state = state.copyWith(status: SessionStatus.anonymous);
        rethrow;
      }
    }
  }

  Future<void> signIn(String email, String password) async {
    final res = await api.postRaw('/auth/sign-in/email', body: {'email': email.trim(), 'password': password});
    final token = res.headers.value('set-auth-token') ?? (res.data is Map ? (res.data as Map)['token']?.toString() : null);
    if (token == null) throw ApiException('Sign-in failed');
    await _config.writeToken(token);
    await reload();
  }

  /// New account from an invitation token (from the emailed link).
  Future<void> registerWithInvite(String token, String name, String password) async {
    final res = await api.postRaw('/invitations/$token/register', body: {'name': name.trim(), 'password': password});
    final bearer = res.headers.value('set-auth-token') ?? (res.data as Map?)?['token']?.toString();
    if (bearer == null) throw ApiException('Registration failed');
    await _config.writeToken(bearer);
    await reload();
  }

  Future<void> acceptInvite(String token) async {
    await api.post<dynamic>('/invitations/$token/accept');
    await reload();
  }

  Future<Map<String, dynamic>> invitationInfo(String token) => api.get<Map<String, dynamic>>('/invitations/$token');

  Future<void> requestPasswordReset(String email) async {
    await api.post<dynamic>('/auth/request-password-reset', body: {
      'email': email.trim(),
      'redirectTo': '${api.baseUrl}/reset-password',
    });
  }

  Future<void> switchOrg(String orgId) async {
    await api.post<dynamic>('/auth/organization/set-active', body: {'organizationId': orgId});
    await reload();
  }

  Future<void> signOut() async {
    try {
      await api.post<dynamic>('/auth/sign-out');
    } catch (_) {}
    await _config.clearToken();
    state = state.copyWith(status: SessionStatus.anonymous, clearMe: true);
  }

  Future<void> forceLogout(String reason) async {
    await _config.clearToken();
    state = state.copyWith(status: SessionStatus.anonymous, clearMe: true, logoutReason: reason);
  }

  Future<void> setLocale(String code) async {
    await _config.setLocale(code);
    state = state.copyWith(translations: await Translations.load(code));
    if (state.status == SessionStatus.authenticated) {
      unawaited(api.post<dynamic>('/auth/update-user', body: {'locale': code}).catchError((_) => null));
    }
  }
}

final sessionProvider = NotifierProvider<SessionController, SessionState>(SessionController.new);

/// Translation helper for widgets: `final t = ref.watch(tProvider); t('chat.send')`.
final tProvider = Provider<String Function(String key, [Map<String, Object?> args])>((ref) {
  final tr = ref.watch(sessionProvider.select((s) => s.translations));
  return (key, [args = const {}]) => tr?.t(key, args) ?? key;
});

/// Maps API/socket error codes to translated messages.
String errorText(Object err, String Function(String, [Map<String, Object?>]) t) {
  String? code;
  var message = err.toString();
  if (err is ApiException) {
    code = err.code;
    message = err.message;
  } else {
    try {
      code = (err as dynamic).code as String?;
    } catch (_) {}
  }
  if (code != null) {
    final key = 'errors.$code';
    final translated = t(key);
    if (translated != key) return translated;
  }
  if (message == 'Network error') return t('errors.NETWORK');
  return message.isEmpty ? t('errors.generic') : message;
}

/// The org's call-recording notice the member must acknowledge. Starts from `GET /me`
/// (`active.recordingNotice`) and is replaced by `org:recording-notice` events.
class RecordingNoticeController extends Notifier<RecordingNotice?> {
  @override
  RecordingNotice? build() => ref.watch(sessionProvider.select((s) => s.me?.active?.recordingNotice));

  void show(RecordingNotice notice) => state = notice;

  /// `POST /api/me/recording-notice/ack` with the `changedAt` the member saw.
  Future<void> acknowledge() async {
    final n = state;
    final api = ref.read(sessionProvider).api;
    if (n == null || api == null) return;
    final res = await api.post<dynamic>('/me/recording-notice/ack', body: {'changedAt': n.changedAt});
    // A newer notice may have arrived meanwhile; only clear the one acknowledged.
    if (state == n) state = res is Map ? RecordingNotice.fromJson(res['recordingNotice']) : null;
    if (state == n) state = null;
  }
}

final recordingNoticeProvider = NotifierProvider<RecordingNoticeController, RecordingNotice?>(RecordingNoticeController.new);
