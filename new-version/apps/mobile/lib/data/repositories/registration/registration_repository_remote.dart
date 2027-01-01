import 'package:mobile/data/repositories/registration/registration_repository.dart';
import 'package:mobile/data/services/account_api.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/registration.dart';
import 'package:sdk_api/sdk_api.dart'
    hide OrganizationRole, Registration, Session;

/// [RegistrationRepository] against the API.
class RegistrationRepositoryRemote implements RegistrationRepository {
  /// Emails lead to `webUrl`.
  RegistrationRepositoryRemote({
    required this._api,
    required this._registration,
    required this._invitations,
    required this._webUrl,
  });

  final AccountApi _api;
  final RegistrationApi _registration;
  final OrganizationInvitationsApi _invitations;
  final String _webUrl;

  @override
  String? pendingInvitation;

  @override
  Future<SignUpOffer> offer(String? inviteToken) async {
    final answer = (await _registration.getRegistration(
      inviteToken: inviteToken,
    )).data!;
    return SignUpOffer(
      isOpen: answer.registrationEnabled,
      invitedEmail: answer.invitedEmail,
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
    final answer = (await _invitations.inspectOrganizationInvitation(
      organizationInvitationToken: OrganizationInvitationToken(token: token),
    )).data!;
    return Invitation(
      organizationName: answer.organizationName,
      email: answer.email,
      role:
          OrganizationRole.values.asNameMap()[answer.role.value
              .toLowerCase()] ??
          OrganizationRole.member,
      hasAccount: answer.accountExists,
      isOpen: answer.status == OrganizationInvitationStatus.PENDING,
    );
  }

  @override
  Future<void> register(String token, String name, String password) async {
    await _invitations.signUpWithOrganizationInvitation(
      organizationInvitationSignUp: OrganizationInvitationSignUp(
        token: token,
        name: name,
        password: password,
      ),
    );
  }

  @override
  Future<void> accept(String token) async {
    final joined = (await _invitations.acceptOrganizationInvitation(
      organizationInvitationToken: OrganizationInvitationToken(token: token),
    )).data!;
    await _api.setActiveOrganization(joined.id);
  }

  @override
  Future<void> requestPasswordReset(String email) =>
      _api.requestPasswordReset(email, '$_webUrl/reset-password');

  @override
  Future<void> resetPassword(String token, String password) =>
      _api.resetPassword(token, password);
}
