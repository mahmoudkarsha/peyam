import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/account/account_repository_remote.dart';
import 'package:mobile/data/services/account_api.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/domain/models/account.dart';

/// The own account. Every method throws an `ApiError`.
abstract interface class AccountRepository {
  /// What others see, in the chosen organization.
  Future<Profile> profile();

  /// Changes the own name, everywhere.
  Future<void> rename(String name);

  /// Changes what the person says about themselves; empty removes it.
  Future<void> describe(String bio);

  /// The language of the emails.
  Future<void> setLanguage(String code);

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
    api: ref.watch(accountApiProvider),
    members: ref.watch(apiClientProvider).sdk.getMembersApi(),
  ),
);
