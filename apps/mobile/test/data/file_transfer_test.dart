import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/services/file_transfer.dart';
import 'package:mobile/shared/errors/api_error.dart';

import '../../testing/fakes/api_adapter.dart';

void main() {
  late ApiAdapter api;
  late ApiAdapter storage;
  late FileTransfer transfer;
  late Directory folder;

  setUp(() async {
    api = ApiAdapter();
    storage = ApiAdapter();
    folder = await Directory.systemTemp.createTemp('transfer');
    addTearDown(() => folder.delete(recursive: true));
    transfer = FileTransfer(
      api: Dio(BaseOptions(baseUrl: 'https://api.example.com'))
        ..httpClientAdapter = api,
      storage: Dio()..httpClientAdapter = storage,
    );
  });

  Matcher failsWith(String? code) =>
      throwsA(isA<ApiError>().having((e) => e.rawCode, 'rawCode', code));

  test('the content link follows where the API points', () async {
    api.answers['GET /v1/files/f1/content'] = const Answer(null, 302, {
      'location': ['https://storage.example.com/f1?key=s'],
    });

    expect(
      await transfer.contentLink('f1'),
      'https://storage.example.com/f1?key=s',
    );
  });

  test('a refused or empty link is an error', () async {
    api.answers['GET /v1/files/f1/content'] = Answer.problem(404, 'NOT_FOUND');
    await expectLater(transfer.contentLink('f1'), failsWith('NOT_FOUND'));

    api.answers['GET /v1/files/f1/content'] = const Answer(null, 302);
    await expectLater(
      transfer.contentLink('f1'),
      throwsA(isA<FileSystemException>()),
    );
  });

  test('a file without a download address is not ready', () async {
    await expectLater(transfer.downloadLink('f1'), failsWith('FILE_NOT_READY'));

    api.answers['GET /v1/files/f1'] = Answer.problem(403, 'FORBIDDEN');
    await expectLater(transfer.downloadLink('f1'), failsWith('FORBIDDEN'));
  });

  test('a failed download leaves no file and keeps the link secret', () async {
    storage.answers['GET /f1'] = const Answer(null, 500);
    final path = '${folder.path}/a/f1';

    await expectLater(
      transfer.download('https://storage.example.com/f1?key=s', path),
      throwsA(
        isA<ApiError>()
            .having((e) => e.response?.statusCode, 'status', 500)
            .having(
              (e) => '${e.requestOptions.uri}',
              'uri',
              isNot(contains('key')),
            ),
      ),
    );
    expect(File(path).existsSync(), isFalse);
  });

  test('a failed upload is an error without the link', () async {
    storage.isOffline = true;
    final file = File('${folder.path}/a')..writeAsStringSync('abc');

    await expectLater(
      transfer.put(
        'https://storage.example.com/up?key=s',
        file.path,
        'text/plain',
      ),
      throwsA(
        isA<ApiError>()
            .having((e) => e.hasNoAnswer, 'no answer', isTrue)
            .having(
              (e) => '${e.requestOptions.uri}',
              'uri',
              isNot(contains('key')),
            ),
      ),
    );
  });
}
