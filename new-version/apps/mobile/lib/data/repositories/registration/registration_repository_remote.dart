import 'package:mobile/data/repositories/registration/registration_repository.dart';
import 'package:mobile/data/services/account_api.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/registration.dart';

/// [RegistrationRepository] against the API.
class RegistrationRepositoryRemote implements RegistrationRepository {
  /// Emails lead to `webUrl`.
  RegistrationRepositoryRemote({required this._api, required this._webUrl});

  final AccountApi _api;
  final String _webUrl;

  @override
  String? pendingInvitation;

  @override
  Future<SignUpOffer> offer(String? inviteToken) async {
    final answer = await _api.registration(inviteToken);
    return SignUpOffer(
      isOpen: answer['registrationEnabled'] == true,
      invitedEmail: answer['invitedEmail'] as String?,
    );
  }

  @override
  Future<void> signUp({
    required String name,
    required String email,
    required String password,
    required String locale,
    String? inviteToken,
  }) => _api.signUp(
    name: name,
    email: email,
    password: password,
    locale: locale,
    inviteToken: inviteToken,
  );

  @override
  Future<Invitation> invitation(String token) async {
    final answer = await _api.invitation(token);
    return Invitation(
      organizationName:
          answer['organizationName'] as String? ??
          '${(answer['organization'] as Map?)?['name'] ?? ''}',
      email: answer['email'] as String,
      role:
          OrganizationRole.values.asNameMap()['${answer['role']}'
              .toLowerCase()] ??
          OrganizationRole.member,
      hasAccount: answer['hasAccount'] == true,
    );
  }

  @override
  Future<void> register(String token, String name, String password) =>
      _api.registerByInvitation(token, name, password);

  @override
  Future<void> accept(String token) => _api.acceptInvitation(token);

  @override
  Future<void> requestPasswordReset(String email) =>
      _api.requestPasswordReset(email, '$_webUrl/reset-password');

  @override
  Future<void> resetPassword(String token, String password) =>
      _api.resetPassword(token, password);
}
