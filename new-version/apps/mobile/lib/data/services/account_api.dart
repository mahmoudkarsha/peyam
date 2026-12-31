import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/services/api_client.dart';

/// What an answer of this class holds.
typedef Json = Map<String, dynamic>;

/// Everything about accounts that the contract doesn't describe (yet), in one
/// place: Better Auth's own addresses, the profile, sign-up and invitations.
///
/// Once the contract has an endpoint, the generated client replaces it here.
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

  /// `GET /v1/me`.
  Future<Json> me() => _send('GET', '/v1/me');

  /// Changes the own name or language.
  Future<void> updateMe({String? name, String? locale}) => _send(
    'PATCH',
    '/v1/me',
    body: {'name': ?name, 'locale': ?locale},
    headers: {'content-type': 'application/merge-patch+json'},
  );

  /// The logins of the person.
  Future<Json> logins() => _send('GET', '/v1/me/sessions');

  /// Ends one login.
  Future<void> revokeLogin(String id) => _send('DELETE', '/v1/me/sessions/$id');

  /// Ends every login but this one.
  Future<void> revokeOtherLogins() =>
      _send('POST', '/v1/me/sessions/revoke-others');

  /// What the sign-up page may offer.
  Future<Json> registration(String? inviteToken) => _send(
    'GET',
    inviteToken == null
        ? '/v1/registration'
        : '/v1/registration?inviteToken=${Uri.encodeQueryComponent(inviteToken)}',
  );

  /// The invitation behind a link. Guessed from the old version.
  Future<Json> invitation(String token) =>
      _send('GET', '/v1/invitations/${Uri.encodeComponent(token)}');

  /// Creates the invited account and signs it in. Guessed from the old version.
  Future<void> registerByInvitation(
    String token,
    String name,
    String password,
  ) => _send(
    'POST',
    '/v1/invitations/${Uri.encodeComponent(token)}/register',
    body: {'name': name, 'password': password},
  );

  /// Joins with the signed-in account. Guessed from the old version.
  Future<void> acceptInvitation(String token) =>
      _send('POST', '/v1/invitations/${Uri.encodeComponent(token)}/accept');
}

/// The account endpoints.
final accountApiProvider = Provider<AccountApi>(
  (ref) => AccountApi(ref.watch(apiClientProvider).dio),
);
