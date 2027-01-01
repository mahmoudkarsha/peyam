import 'package:mobile/data/repositories/account/account_repository.dart';
import 'package:mobile/domain/models/account.dart';
import 'package:sdk_api/sdk_api.dart';

/// [AccountRepository] against the API.
class AccountRepositoryRemote implements AccountRepository {
  /// `members` is the generated client.
  AccountRepositoryRemote({required this._own, required this._members});

  final ProfileApi _own;
  final MembersApi _members;

  @override
  Future<Profile> profile() async {
    final profile = (await _members.getMyMemberProfile()).data!;
    return Profile(handle: profile.handle, bio: profile.bio);
  }

  @override
  Future<void> rename(String name) async {
    await _own.updateMe(meChanges: MeChanges(name: name));
  }

  @override
  Future<void> describe(String bio) async {
    // The generated client leaves out what is null, so an empty text stands for
    // "remove it".
    await _members.updateMyMemberProfile(
      myMemberProfileChanges: MyMemberProfileChanges(bio: bio),
    );
  }

  @override
  Future<void> setLanguage(String code) async {
    await _own.updateMe(meChanges: MeChanges(locale: code));
  }

  @override
  Future<List<Login>> logins() async {
    final answer = (await _own.listSessions()).data!;
    return [
      for (final entry in answer.items)
        Login(
          id: entry.id,
          isThisDevice: entry.current,
          lastUsedAt: entry.updatedAt,
          device: entry.userAgent,
        ),
    ];
  }

  @override
  Future<void> signOutLogin(String id) async {
    await _own.revokeSession(sessionId: id);
  }

  @override
  Future<void> signOutOthers() async {
    await _own.revokeOtherSessions();
  }
}
