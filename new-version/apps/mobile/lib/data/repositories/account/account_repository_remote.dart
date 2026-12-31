import 'package:mobile/data/repositories/account/account_repository.dart';
import 'package:mobile/data/services/account_api.dart';
import 'package:mobile/domain/models/account.dart';
import 'package:sdk_api/sdk_api.dart';

/// [AccountRepository] against the API.
class AccountRepositoryRemote implements AccountRepository {
  /// `members` is the generated client.
  AccountRepositoryRemote({required this._api, required this._members});

  final AccountApi _api;
  final MembersApi _members;

  @override
  Future<Profile> profile() async {
    final profile = (await _members.getMyMemberProfile()).data!;
    return Profile(handle: profile.handle, bio: profile.bio);
  }

  @override
  Future<void> rename(String name) => _api.updateMe(name: name);

  @override
  Future<void> describe(String bio) async {
    // The generated client leaves out what is null, so an empty text stands for
    // "remove it".
    await _members.updateMyMemberProfile(
      myMemberProfileChanges: MyMemberProfileChanges(bio: bio),
    );
  }

  @override
  Future<void> setLanguage(String code) => _api.updateMe(locale: code);

  @override
  Future<List<Login>> logins() async {
    final answer = await _api.logins();
    return [
      for (final entry in (answer['items'] as List).cast<Json>())
        Login(
          id: entry['id'] as String,
          isThisDevice: entry['current'] as bool,
          lastUsedAt: DateTime.parse(entry['updatedAt'] as String),
          device: entry['userAgent'] as String?,
        ),
    ];
  }

  @override
  Future<void> signOutLogin(String id) => _api.revokeLogin(id);

  @override
  Future<void> signOutOthers() => _api.revokeOtherLogins();
}
