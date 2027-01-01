import 'package:dio/dio.dart';
import 'package:mobile/data/repositories/account/account_repository.dart';
import 'package:mobile/data/services/merge_patch.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/account.dart';
import 'package:sdk_api/sdk_api.dart';

/// [AccountRepository] against the API.
class AccountRepositoryRemote implements AccountRepository {
  /// `members` is the generated client; `dio` sends merge patches.
  AccountRepositoryRemote({
    required this._own,
    required this._members,
    required this._files,
    required this._dio,
  });

  final ProfileApi _own;
  final MembersApi _members;
  final FilesApi _files;
  final Dio _dio;

  static const _profilePath = '/v1/me/member-profile';

  @override
  Future<Profile> profile() async {
    final profile = (await _members.getMyMemberProfile()).data!;
    return Profile(
      handle: profile.handle,
      bio: profile.bio,
      pictureFileId: profile.pictureFileId,
    );
  }

  @override
  Future<void> rename(String name) async {
    await _own.updateMe(meChanges: MeChanges(name: name));
  }

  @override
  Future<void> describe(String bio) async {
    await mergePatch(_dio, _profilePath, {'bio': bio.isEmpty ? null : bio});
  }

  @override
  Future<String> setPicture(Attachment picture) async {
    final file = (await _files.createFile(
      purpose: FilePurpose.MEMBER_PICTURE,
      file: await MultipartFile.fromFile(picture.path, filename: picture.name),
    )).data!;
    await _members.updateMyMemberProfile(
      myMemberProfileChanges: MyMemberProfileChanges(pictureFileId: file.id),
    );
    return file.id;
  }

  @override
  Future<void> removePicture() async {
    await mergePatch(_dio, _profilePath, {'pictureFileId': null});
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
