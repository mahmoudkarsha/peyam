import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/account/account_repository_remote.dart';
import 'package:mobile/data/services/account_api.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/domain/models/account.dart';
import 'package:mobile/domain/models/chat.dart';

/// The own account. Every method throws an `ApiError`.
abstract interface class AccountRepository {
  /// What others see, in the chosen organization.
  Future<Profile> profile();

  /// Changes the own name, everywhere.
  Future<void> rename(String name);

  /// Changes what the person says about themselves; empty removes it.
  Future<void> describe(String bio);

  /// Sets the own picture from a file on the phone; its ID.
  Future<String> setPicture(Attachment picture);

  /// Removes the own picture.
  Future<void> removePicture();

  /// The language of the emails.
  Future<void> setLanguage(String code);

  /// Starts setting up a second step; it is on after [confirmSecondStep].
  /// Nothing of the answer is kept.
  Future<({String totpUri, List<String> backupCodes})> startSecondStep(
    String password,
  );

  /// Switches the second step on with a code of the authenticator app.
  Future<void> confirmSecondStep(String code);

  /// Switches the second step off.
  Future<void> disableSecondStep(String password);

  /// New backup codes, to be shown once.
  Future<List<String>> newBackupCodes(String password);

  /// Where the person is signed in.
  Future<List<Login>> logins();

  /// Ends one login.
  Future<void> signOutLogin(String id);

  /// Ends every other login.
  Future<void> signOutOthers();
}

/// The account repository.
final accountRepositoryProvider = Provider<AccountRepository>(
  (ref) => AccountRepositoryRemote(
    own: ref.watch(apiClientProvider).sdk.getProfileApi(),
    members: ref.watch(apiClientProvider).sdk.getMembersApi(),
    files: ref.watch(apiClientProvider).sdk.getFilesApi(),
    dio: ref.watch(apiClientProvider).dio,
    auth: ref.watch(accountApiProvider),
  ),
);
