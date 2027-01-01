import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/media/media_repository_local.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/device_files.dart';
import 'package:mobile/data/services/file_transfer.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/shared/errors/api_error.dart';
import 'package:mobile/shared/files/attachment_source.dart';
import 'package:mobile/shared/files/file_opening.dart';

import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/session_store_fake.dart';

class _Device implements DeviceFiles {
  final calls = <String>[];
  var picked = <PickedFile>[];

  /// What was in the file that was handed to "save".
  String? saved;

  @override
  Future<List<PickedFile>> pick(AttachmentSource source) async => picked;

  @override
  Future<FileOpening> open(String path, String contentType) async {
    calls.add('open $contentType');
    return FileOpening.noApp;
  }

  @override
  Future<void> share(String path, String name) async =>
      calls.add('share $name');

  @override
  Future<bool> save(String path, String name) async {
    saved = File(path).readAsStringSync();
    calls.add('save $name');
    return true;
  }
}

const _file = FileRef(
  id: 'f1',
  name: 'a.pdf',
  contentType: 'application/pdf',
  sizeBytes: 3,
);

void main() {
  late Directory folder;
  late ApiAdapter api;
  late ApiAdapter storage;
  late _Device device;
  late MediaRepositoryLocal media;

  setUp(() async {
    folder = await Directory.systemTemp.createTemp('media');
    addTearDown(() => folder.delete(recursive: true));
    api = ApiAdapter({
      'GET /v1/files/f1': const Answer({
        'downloadUrl': 'https://storage.example.com/f1',
      }),
      'GET /v1/files/f1/content': const Answer(null, 302, {
        'location': ['/small'],
      }),
    });
    storage = ApiAdapter();
    device = _Device();
    final client = ApiClient(
      baseUrl: 'https://api.example.com',
      store: SessionStoreFake('t'),
      language: () => 'en',
      report: (_) {},
      adapter: api,
    );
    addTearDown(client.close);
    media = MediaRepositoryLocal(
      settings: client.sdk.getOrganizationSettingsApi(),
      device: device,
      transfer: FileTransfer(
        api: client.dio,
        storage: Dio()..httpClientAdapter = storage,
      ),
      directory: () async => folder,
    );
  });

  test('what is picked is copied, with a harmless name', () async {
    final original = File('${folder.path}/x.txt')..writeAsStringSync('hello');
    device.picked = [(path: original.path, name: '../note.pdf')];

    final picked = (await media.pick(AttachmentSource.files)).single;
    original.deleteSync();

    expect(picked.name, '__note.pdf');
    expect(picked.contentType, 'application/pdf');
    expect(picked.sizeBytes, 5);
    expect(File(picked.path).readAsStringSync(), 'hello');
  });

  test('a file is downloaded once, also when asked twice', () async {
    final paths = await Future.wait([
      media.download(_file),
      media.download(_file),
    ]);
    await media.download(_file);

    expect(paths.toSet(), hasLength(1));
    expect(paths.first, endsWith('files/f1/a.pdf'));
    expect(storage.requests, hasLength(1));
  });

  test('a download that failed is said once, and can be tried again', () async {
    final answer = api.answers['GET /v1/files/f1']!;
    api.answers['GET /v1/files/f1'] = Answer.problem(409, 'FILE_NOT_READY');

    await expectLater(media.download(_file), throwsA(isA<ApiError>()));
    expect(storage.requests, isEmpty);

    api.answers['GET /v1/files/f1'] = answer;
    expect(await media.download(_file), endsWith('files/f1/a.pdf'));
  });

  test('pictures of both sizes are kept apart', () async {
    final small = await media.picture('f1', isSmall: true);
    final large = await media.picture('f1');

    expect(small, endsWith('pictures/f1-small'));
    expect(large, endsWith('pictures/f1-large'));
    expect(api.requests.map((r) => r.uri.queryParameters['size']), [
      'SMALL',
      'LARGE',
    ]);
    expect(await media.link('f1'), 'https://api.example.com/small');
  });

  test('opening, sharing and saving hand the file to the phone', () async {
    expect(await media.open('/a', 'text/plain'), FileOpening.noApp);
    await media.share(_file);
    expect(await media.save(_file), isTrue);

    expect(device.calls, ['open text/plain', 'share a.pdf', 'save a.pdf']);
  });

  test('an export is handed over and then removed', () async {
    expect(await media.saveText('chat.json', '{"a":1}'), isTrue);

    expect(device.saved, '{"a":1}');
    expect(File('${folder.path}/export/chat.json').existsSync(), isFalse);
  });

  test('the upload limit is unknown without an answer', () async {
    api.isOffline = true;

    expect(await media.uploadLimit(), isNull);
  });
}
