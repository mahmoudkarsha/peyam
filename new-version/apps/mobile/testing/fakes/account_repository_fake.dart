import 'package:mobile/data/repositories/account/account_repository.dart';
import 'package:mobile/domain/models/account.dart';
import 'package:mobile/domain/models/chat.dart';

/// An account in memory.
class AccountRepositoryFake implements AccountRepository {
  /// What was called, in order.
  final calls = <String>[];

  /// Thrown by the next calls, when set.
  Exception? failure;

  /// What [profile] answers.
  Profile ownProfile = const Profile(handle: 'sara', bio: 'Hello');

  /// What [logins] answers.
  List<Login> ownLogins = [
    Login(id: 'other', isThisDevice: false, lastUsedAt: DateTime(2026, 12, 1)),
    Login(
      id: 'this',
      isThisDevice: true,
      lastUsedAt: DateTime(2026, 12, 31),
      device: 'Mobile app (android)',
    ),
  ];

  Future<void> _call(String call) async {
    calls.add(call);
    if (failure case final failure?) throw failure;
  }

  @override
  Future<Profile> profile() async {
    await _call('profile');
    return ownProfile;
  }

  @override
  Future<void> rename(String name) => _call('rename $name');

  @override
  Future<void> describe(String bio) => _call('describe $bio');

  @override
  Future<String> setPicture(Attachment picture) async {
    await _call('picture ${picture.name}');
    return 'picture-1';
  }

  @override
  Future<void> removePicture() => _call('noPicture');

  @override
  Future<void> setLanguage(String code) => _call('language $code');

  /// What the setup of a second step answers.
  ({String totpUri, List<String> backupCodes}) secondStep = (
    totpUri: 'otpauth://totp/Test:sara?secret=ABCD2345EFGH6789&issuer=Test',
    backupCodes: ['aaaaa-11111', 'bbbbb-22222'],
  );

  @override
  Future<({String totpUri, List<String> backupCodes})> startSecondStep(
    String password,
  ) async {
    await _call('startSecondStep $password');
    return secondStep;
  }

  @override
  Future<void> confirmSecondStep(String code) => _call('confirm $code');

  @override
  Future<void> disableSecondStep(String password) => _call('disable $password');

  @override
  Future<List<String>> newBackupCodes(String password) async {
    await _call('newCodes $password');
    return secondStep.backupCodes;
  }

  @override
  Future<List<Login>> logins() async {
    await _call('logins');
    return [...ownLogins];
  }

  @override
  Future<void> signOutLogin(String id) => _call('end $id');

  @override
  Future<void> signOutOthers() => _call('endOthers');
}
