import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/chat/chat_repository_remote.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/file_transfer.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/shared/files/file_types.dart';

import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/chat_store_fake.dart';
import '../../testing/fakes/live_connection_fake.dart';
import '../../testing/fakes/session_store_fake.dart';

/// The upload of a file stands still, halfway.
class _StandingUpload extends ApiAdapter {
  final gate = Completer<void>();

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    if (options.uri.path == '/v1/files') {
      requests.add(options);
      options.onSendProgress?.call(1, 2);
      await gate.future;
    }
    return super.fetch(options, requestStream, cancelFuture);
  }
}

void main() {
  test('a file name from somebody else stays one harmless name', () {
    for (final name in [
      '../../databases/key',
      r'..\..\key',
      '..',
      '.',
      '/etc/passwd',
      'a\u0000b',
      '',
    ]) {
      final safe = safeName(name);
      expect(safe, isNot(contains('/')), reason: name);
      expect(safe, isNot(contains(r'\')), reason: name);
      expect(safe, isNot(startsWith('.')), reason: name);
      expect(safe, isNotEmpty, reason: name);
    }
    // A mark that turns the reading order would hide the real end.
    expect(safeName('photo\u202egpj.exe'), 'photo_gpj.exe');
    // A long name keeps its end and fits into the file system.
    final long = safeName('${'🎉' * 200}.pdf');
    expect(long, endsWith('.pdf'));
    expect(utf8.encode(long).length, lessThanOrEqualTo(200));
  });

  test('a file that is going out says how far it is, and stops', () async {
    final folder = await Directory.systemTemp.createTemp('upload');
    addTearDown(() => folder.delete(recursive: true));
    final file = File('${folder.path}/a.pdf')..writeAsStringSync('content');
    final api = _StandingUpload();
    final client = ApiClient(
      baseUrl: 'https://api.example.com',
      store: SessionStoreFake('t'),
      language: () => 'en',
      report: (_) {},
      adapter: api,
    );
    addTearDown(client.close);
    final sdk = client.sdk;
    final chat = ChatRepositoryRemote(
      userId: 'me',
      documentName: 'org-1-me',
      conversations: sdk.getConversationsApi(),
      messages: sdk.getMessagesApi(),
      files: sdk.getFilesApi(),
      presence: sdk.getPresenceApi(),
      live: LiveConnectionFake(),
      store: ChatStoreFake(),
      transfer: FileTransfer(api: client.dio),
    );
    addTearDown(chat.dispose);

    final sent = chat.send(
      'c1',
      type: MessageType.file,
      file: Attachment(
        path: file.path,
        name: 'a.pdf',
        contentType: 'application/pdf',
        sizeBytes: 7,
      ),
    );
    await Future<void>.delayed(const Duration(milliseconds: 100));
    final id = chat.current.outbox.single.clientMessageId;
    expect(chat.current.uploads[id], 0.5);

    await chat.discard(id);
    await sent;

    expect(chat.current.outbox, isEmpty);
    expect(chat.current.uploads, isEmpty);
    // Nothing of it was sent as a message.
    expect(api.calls, isNot(contains('POST /v1/conversations/c1/messages')));
    api.gate.complete();
  });
}
