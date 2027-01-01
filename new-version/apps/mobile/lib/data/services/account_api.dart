import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/services/api_client.dart';

/// What an answer of this class holds.
typedef Json = Map<String, dynamic>;

/// Better Auth's own addresses, which the contract doesn't describe. Everything
/// else about accounts comes from the generated client.
/// Every method throws an `ApiError`.
class AccountApi {
  /// On the app's one dio, which adds the session.
  AccountApi(this._dio);

  final Dio _dio;

  /// The cookies of the second step, between the password and the code.
  String? _secondStepCookie;

  static const _auth = '/api/auth';

  Future<Json> _send(
    String method,
    String path, {
    Object? body,
    Map<String, String> headers = const {},
  }) async {
    final response = await _dio.request<dynamic>(
      path,
      data: body,
      options: Options(method: method, headers: headers),
    );
    return response.data is Json ? response.data as Json : <String, dynamic>{};
  }

  /// Returns whether a second step is missing.
  Future<bool> signIn(String email, String password) async {
    final response = await _dio.post<dynamic>(
      '$_auth/sign-in/email',
      data: {'email': email, 'password': password},
    );
    final data = response.data;
    if (data is! Map || data['twoFactorRedirect'] != true) return false;
    _secondStepCookie = [
      for (final cookie in response.headers['set-cookie'] ?? const <String>[])
        if (cookie.split('=').first.contains('two_factor'))
          cookie.split(';').first,
    ].join('; ');
    return true;
  }

  /// Sends the code of the authenticator app, or a recovery code.
  Future<void> verifySecondStep(String code, {required bool isRecovery}) async {
    final method = isRecovery ? 'verify-backup-code' : 'verify-totp';
    await _send(
      'POST',
      '$_auth/two-factor/$method',
      body: {'code': code},
      headers: {'cookie': ?_secondStepCookie},
    );
    _secondStepCookie = null;
  }

  /// Makes a key for an authenticator app, and backup codes. The second step
  /// is on once a code of that key was sent to [confirmSecondStep].
  Future<({String totpUri, List<String> backupCodes})> startSecondStep(
    String password,
  ) async {
    final answer = await _send(
      'POST',
      '$_auth/two-factor/enable',
      body: {'password': password},
    );
    return (
      totpUri: answer['totpURI'] as String? ?? '',
      backupCodes: _codes(answer),
    );
  }

  /// Switches the second step on. The login gets a new session, which the
  /// app's interceptor keeps.
  Future<void> confirmSecondStep(String code) =>
      _send('POST', '$_auth/two-factor/verify-totp', body: {'code': code});

  /// Switches the second step off.
  Future<void> disableSecondStep(String password) =>
      _send('POST', '$_auth/two-factor/disable', body: {'password': password});

  /// New backup codes; the old ones stop working.
  Future<List<String>> newBackupCodes(String password) async => _codes(
    await _send(
      'POST',
      '$_auth/two-factor/generate-backup-codes',
      body: {'password': password},
    ),
  );

  static List<String> _codes(Json answer) => [
    for (final code in answer['backupCodes'] as List? ?? const <Object>[])
      '$code',
  ];

  /// The user of the stored login, or null when it is over.
  Future<Json?> session() async {
    final answer = await _send('GET', '$_auth/get-session');
    return answer['user'] as Json?;
  }

  /// Ends the login of this phone.
  Future<void> signOut() => _send('POST', '$_auth/sign-out', body: <Never>{});

  /// Replaces the password and ends the other logins.
  Future<void> changePassword(String current, String next) => _send(
    'POST',
    '$_auth/change-password',
    body: {
      'currentPassword': current,
      'newPassword': next,
      'revokeOtherSessions': true,
    },
  );

  /// Asks for the email with the link; it leads to [redirectTo].
  Future<void> requestPasswordReset(String email, String redirectTo) => _send(
    'POST',
    '$_auth/request-password-reset',
    body: {'email': email, 'redirectTo': redirectTo},
  );

  /// Sets the password with the token of the link.
  Future<void> resetPassword(String token, String password) => _send(
    'POST',
    '$_auth/reset-password',
    body: {'token': token, 'newPassword': password},
  );

  /// Creates an account. The API sends an email to confirm the address.
  Future<void> signUp({
    required String name,
    required String email,
    required String password,
    required String locale,
    String? inviteToken,
  }) => _send(
    'POST',
    '$_auth/sign-up/email',
    body: {
      'name': name,
      'email': email,
      'password': password,
      'locale': locale,
    },
    headers: {'x-invite-token': ?inviteToken},
  );

  /// Works in this organization from now on.
  Future<void> setActiveOrganization(String id) => _send(
    'POST',
    '$_auth/organization/set-active',
    body: {'organizationId': id},
  );
}

/// The account endpoints.
final accountApiProvider = Provider<AccountApi>(
  (ref) => AccountApi(ref.watch(apiClientProvider).dio),
);
