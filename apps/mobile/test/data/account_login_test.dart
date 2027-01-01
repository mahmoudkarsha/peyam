import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/account/account_repository_remote.dart';
import 'package:mobile/data/services/account_api.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/domain/models/chat.dart';

import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/session_store_fake.dart';

void main() {
  late ApiAdapter api;
  late AccountRepositoryRemote account;

  setUp(() {
    api = ApiAdapter();
    final client = ApiClient(
      baseUrl: 'https://api.example.com',
      store: SessionStoreFake('t'),
      language: () => 'en',
      report: (_) {},
      adapter: api,
    );
    addTearDown(client.close);
    account = AccountRepositoryRemote(
      auth: AccountApi(client.dio),
      own: client.sdk.getProfileApi(),
      members: client.sdk.getMembersApi(),
      files: client.sdk.getFilesApi(),
      dio: client.dio,
    );
  });

  Object? body() {
    final data = api.requests.last.data;
    return data is String ? jsonDecode(data) : data;
  }

  test('the second step is set up with its key and codes', () async {
    api.answers['POST /api/auth/two-factor/enable'] = const Answer({
      'totpURI': 'otpauth://totp/x',
      'backupCodes': ['a', 'b'],
    });
    api.answers['POST /api/auth/two-factor/generate-backup-codes'] =
        const Answer({
          'backupCodes': ['c'],
        });

    final started = await account.startSecondStep('secret');
    expect(started.totpUri, 'otpauth://totp/x');
    expect(started.backupCodes, ['a', 'b']);

    await account.confirmSecondStep('123456');
    expect(body(), {'code': '123456'});
    expect(await account.newBackupCodes('secret'), ['c']);
    await account.disableSecondStep('secret');
    expect(api.calls.last, 'POST /api/auth/two-factor/disable');
    expect(body(), {'password': 'secret'});
  });

  test('the name and the language are changed', () async {
    const me = Answer({
      'user': {
        'id': 'user-1',
        'email': 'sara@example.com',
        'name': 'Sara',
        'locale': 'en',
      },
      'organizations': <Object>[],
      'twoFactorEnabled': false,
      'superAdmin': false,
    });
    api.answers['PATCH /v1/me'] = me;

    await account.rename('Sara Aziz');
    expect(body(), {'name': 'Sara Aziz'});
    await account.setLanguage('ku');
    expect(body(), {'locale': 'ku'});
  });

  test('a picture is uploaded, set and removed', () async {
    api.answers['POST /v1/files'] = const Answer({
      'id': 'f1',
      'name': 'a.png',
      'contentType': 'image/png',
      'sizeBytes': 3,
      'purpose': 'MEMBER_PICTURE',
      'status': 'READY',
      'createdAt': '2026-12-31T10:00:00Z',
    }, 201);
    api.answers['PATCH /v1/me/member-profile'] = const Answer({
      'userId': 'user-1',
      'name': 'Sara',
      'role': 'MEMBER',
      'online': true,
    });
    final folder = await Directory.systemTemp.createTemp('picture');
    addTearDown(() => folder.delete(recursive: true));
    final file = File('${folder.path}/a.png')..writeAsStringSync('png');

    final id = await account.setPicture(
      Attachment(
        path: file.path,
        name: 'a.png',
        contentType: 'image/png',
        sizeBytes: 3,
      ),
    );

    expect(id, 'f1');
    expect(body(), {'pictureFileId': 'f1'});
    await account.removePicture();
    expect(api.requests.last.data, {'pictureFileId': null});
  });

  test('the logins are listed and can be ended', () async {
    api.answers['GET /v1/me/sessions'] = const Answer({
      'items': [
        {
          'id': 's1',
          'current': true,
          'createdAt': '2026-12-01T10:00:00Z',
          'updatedAt': '2026-12-31T10:00:00Z',
          'expiresAt': '2027-01-31T10:00:00Z',
          'userAgent': 'Pixel',
        },
      ],
    });

    final login = (await account.logins()).single;
    expect((login.id, login.isThisDevice, login.device), ('s1', true, 'Pixel'));

    await account.signOutLogin('s1');
    expect(api.calls.last, 'DELETE /v1/me/sessions/s1');
    await account.signOutOthers();
    expect(api.calls.last, 'POST /v1/me/sessions/revoke-others');
  });
}
