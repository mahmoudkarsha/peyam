import 'package:mobile/data/repositories/registration/registration_repository.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/registration.dart';

/// Sign-up and invitations in memory.
class RegistrationRepositoryFake implements RegistrationRepository {
  /// What was called, in order.
  final calls = <String>[];

  /// Thrown by the next calls, when set.
  Exception? failure;

  /// What [offer] answers.
  SignUpOffer signUpOffer = const SignUpOffer(isOpen: true);

  /// Whether the invited address has an account.
  bool hasAccount = false;

  /// Whether the invitation can still be used.
  bool isOpen = true;

  @override
  String? pendingInvitation;

  Future<void> _call(String call) async {
    calls.add(call);
    if (failure case final failure?) throw failure;
  }

  @override
  Future<SignUpOffer> offer(String? inviteToken) async {
    await _call('offer $inviteToken');
    return signUpOffer;
  }

  @override
  Future<void> signUp({
    required String name,
    required String email,
    required String password,
    required String locale,
    String? inviteToken,
  }) => _call('signUp $name $email $locale $inviteToken');

  @override
  Future<Invitation> invitation(String token) async {
    await _call('invitation $token');
    return Invitation(
      organizationName: 'Rojava Press',
      email: 'sara@example.com',
      role: OrganizationRole.member,
      hasAccount: hasAccount,
      isOpen: isOpen,
    );
  }

  @override
  Future<void> register(String token, String name, String password) =>
      _call('register $token $name');

  @override
  Future<void> accept(String token) => _call('accept $token');

  @override
  Future<void> requestPasswordReset(String email) => _call('forgot $email');

  @override
  Future<void> resetPassword(String token, String password) =>
      _call('reset $token');
}
