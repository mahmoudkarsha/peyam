import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/registration/registration_repository.dart';
import 'package:mobile/domain/models/registration.dart';
import 'package:mobile/shared/i18n/locale_controller.dart';

/// What the sign-up screen shows.
class SignUpState {
  /// [isDone]: the account exists and the email to confirm is on its way.
  const SignUpState({required this.offer, this.isDone = false});

  /// What may be offered.
  final SignUpOffer offer;

  /// Whether the account was created.
  final bool isDone;
}

/// Creates an account, when the platform allows it or somebody was invited.
class SignUpViewModel extends AsyncNotifier<SignUpState> {
  /// [inviteToken] is from the link of an account invitation.
  SignUpViewModel(this.inviteToken);

  /// The secret of the link, or null.
  final String? inviteToken;

  @override
  Future<SignUpState> build() async => SignUpState(
    offer: await ref.watch(registrationRepositoryProvider).offer(inviteToken),
  );

  /// Throws an `ApiError`, which the form shows.
  Future<void> signUp(String name, String email, String password) async {
    final offer = state.requireValue.offer;
    await ref
        .read(registrationRepositoryProvider)
        .signUp(
          name: name,
          email: offer.invitedEmail ?? email,
          password: password,
          locale: ref.read(localeProvider).languageCode,
          inviteToken: inviteToken,
        );
    state = AsyncData(SignUpState(offer: offer, isDone: true));
  }
}

/// The view model of the sign-up.
final signUpViewModelProvider = AsyncNotifierProvider.autoDispose
    .family<SignUpViewModel, SignUpState, String?>(SignUpViewModel.new);
