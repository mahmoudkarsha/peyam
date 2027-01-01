import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/account/account_repository.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/session.dart';

/// Where the person is in setting up or changing their second step.
enum SecondStepStage {
  /// The password is asked for, or nothing is going on.
  idle,

  /// The key is to be put into the authenticator app.
  key,

  /// The backup codes are shown, this one time.
  codes,
}

/// What the screens of the second step show. The key and the codes are only
/// here, while a screen is open, and are never stored.
class SecondStepState {
  /// Nothing is going on.
  const SecondStepState({
    this.stage = SecondStepStage.idle,
    this.totpUri = '',
    this.backupCodes = const [],
  });

  /// What is shown.
  final SecondStepStage stage;

  /// The `otpauth://` link for the authenticator app.
  final String totpUri;

  /// The backup codes.
  final List<String> backupCodes;

  /// The key to type or paste into the authenticator app.
  String get secret => Uri.tryParse(totpUri)?.queryParameters['secret'] ?? '';
}

/// Setting up, switching off, new backup codes.
class SecondStepViewModel extends Notifier<SecondStepState> {
  @override
  SecondStepState build() => const SecondStepState();

  AccountRepository get _account => ref.read(accountRepositoryProvider);

  /// Makes the key, after the password.
  Future<void> start(String password) async {
    final answer = await _account.startSecondStep(password);
    if (!ref.mounted) return;
    state = SecondStepState(
      stage: SecondStepStage.key,
      totpUri: answer.totpUri,
      backupCodes: answer.backupCodes,
    );
  }

  /// A code of the app: the second step is on, and the codes are shown.
  Future<void> confirm(String code) async {
    await _account.confirmSecondStep(code);
    if (!ref.mounted) return;
    state = SecondStepState(
      stage: SecondStepStage.codes,
      backupCodes: state.backupCodes,
    );
  }

  /// New backup codes.
  Future<void> newCodes(String password) async {
    final codes = await _account.newBackupCodes(password);
    if (!ref.mounted) return;
    state = SecondStepState(stage: SecondStepStage.codes, backupCodes: codes);
  }

  /// Switches it off.
  Future<void> disable(String password) async {
    await _account.disableSecondStep(password);
    if (!ref.mounted) return;
    await ref.read(sessionRepositoryProvider).finishSecondStepSetup();
  }

  /// The codes are saved: they are forgotten, and the app looks again.
  Future<void> finish() async {
    state = const SecondStepState();
    await ref.read(sessionRepositoryProvider).finishSecondStepSetup();
  }

  /// To another organization, which may not ask for it.
  Future<void> switchTo(String organizationId) =>
      ref.read(sessionRepositoryProvider).chooseOrganization(organizationId);

  /// Out.
  Future<void> signOut() => ref.read(sessionRepositoryProvider).signOut();
}

/// The view model of the second step's screens.
final secondStepViewModelProvider =
    NotifierProvider.autoDispose<SecondStepViewModel, SecondStepState>(
      SecondStepViewModel.new,
    );

/// Who is asked for a second step, or looks at theirs.
final secondStepPersonProvider = Provider.autoDispose<Me?>(
  (ref) => switch (ref.watch(sessionProvider)) {
    SignedIn(:final me) || SecondStepSetupNeeded(:final me) => me,
    _ => null,
  },
);
