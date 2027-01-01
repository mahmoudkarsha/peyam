import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/shared/errors/api_error.dart';

import '../../testing/fakes/api_adapter.dart';
import '../../testing/fakes/chat_rig.dart';

const _send = 'POST /v1/conversations/c1/messages';

void main() {
  late ChatRig rig;
  late Directory folder;

  setUp(() async {
    rig = ChatRig();
    folder = await Directory.systemTemp.createTemp('sending');
    addTearDown(() => folder.delete(recursive: true));
  });

  Attachment attachment({int size = 3}) {
    final file = File('${folder.path}/a.pdf')..writeAsStringSync('pdf');
    return Attachment(
      path: file.path,
      name: 'a.pdf',
      contentType: 'application/pdf',
      sizeBytes: size,
    );
  }

  Map<String, Object> stored(String status) => {
    'id': 'f1',
    'name': 'a.pdf',
    'contentType': 'application/pdf',
    'sizeBytes': 3,
    'purpose': 'MESSAGE',
    'status': status,
    'createdAt': '2026-12-31T10:00:00Z',
  };

  /// Sends and waits until nothing moves any more.
  Future<void> sendFile(ChatRepository chat, Attachment file) async {
    await chat.send('c1', type: MessageType.file, file: file);
    await pumpEventQueue(times: 100);
  }

  void takesMessages() =>
      rig.api.answers[_send] = Answer(wireMessage(2, sender: 'user-1'), 201);

  test('an own message can be edited', () async {
    final chat = await rig.opened();
    rig.api.answers['PATCH /v1/messages/m1'] = Answer(
      wireMessage(
        1,
        text: 'corrected',
        more: {'editedAt': '2026-12-31T10:01:00Z'},
      ),
    );

    await chat.edit('m1', 'corrected');

    final message = chat.current.histories['c1']!.messages.single;
    expect(message.text, 'corrected');
    expect(message.editedAt, isNotNull);
  });

  test('a deleted message loses its text', () async {
    final chat = await rig.opened();

    await chat.delete('m1');

    expect(rig.api.calls.last, 'DELETE /v1/messages/m1');
    final message = chat.current.histories['c1']!.messages.single;
    expect(message.isDeleted, isTrue);
    expect(message.text, isNull);
  });

  test('a refused deletion leaves the message', () async {
    final chat = await rig.opened();
    rig.api.answers['DELETE /v1/messages/m1'] = Answer.problem(403, 'NO');

    await expectLater(chat.delete('m1'), throwsA(isA<ApiError>()));

    expect(chat.current.histories['c1']!.messages.single.text, 'Silav');
  });

  test('a file is uploaded and then the message is sent', () async {
    rig.api.answers['POST /v1/files'] = Answer(stored('READY'), 201);
    takesMessages();
    final chat = await rig.opened();
    final file = attachment();

    await sendFile(chat, file);

    expect(rig.api.calls, containsAllInOrder(['POST /v1/files', _send]));
    expect(rig.api.requests.last.data, contains('"fileId":"f1"'));
    expect(chat.current.outbox, isEmpty);
    // The app's own copy is no longer needed.
    expect(File(file.path).existsSync(), isFalse);
  });

  test('a file that is still checked waits for the word', () async {
    rig.api.answers['POST /v1/files'] = Answer(stored('PENDING'), 201);
    takesMessages();
    final chat = await rig.opened();

    await sendFile(chat, attachment());

    expect(chat.current.outbox.single.state, OutgoingState.checking);
    expect(rig.api.calls, isNot(contains(_send)));

    rig.live.emit('FILE_CHECKED', {
      'file': {'id': 'f1', 'status': 'READY'},
    });
    await pumpEventQueue(times: 100);

    expect(rig.api.calls, contains(_send));
    expect(chat.current.outbox, isEmpty);
  });

  test('a missed word about a file is asked for on reconnecting', () async {
    rig.api.answers['POST /v1/files'] = Answer(stored('PENDING'), 201);
    rig.api.answers['GET /v1/files/f1'] = Answer(stored('REJECTED'));
    final chat = await rig.opened();
    final notices = <ChatNotice>[];
    chat.notices.listen(notices.add);
    await sendFile(chat, attachment());

    await chat.resume();
    await pumpEventQueue();

    expect(chat.current.outbox.single.errorCode, 'FILE_REJECTED');
    expect(notices.single, isA<FileRefused>());
  });

  test('a refused file is uploaded again on the next try', () async {
    rig.api.answers['POST /v1/files'] = Answer(stored('REJECTED'), 201);
    takesMessages();
    final chat = await rig.opened();
    await sendFile(chat, attachment());
    final item = chat.current.outbox.single;
    expect(item.state, OutgoingState.failed);

    rig.api.answers['POST /v1/files'] = Answer(stored('READY'), 201);
    await chat.retry(item.clientMessageId);
    await pumpEventQueue(times: 100);

    expect(chat.current.outbox, isEmpty);
    expect(rig.api.calls.where((c) => c == 'POST /v1/files'), hasLength(2));
  });

  test('a file that is gone from the phone is said', () async {
    final chat = await rig.opened();
    final file = attachment();
    File(file.path).deleteSync();

    await sendFile(chat, file);

    expect(chat.current.outbox.single.state, OutgoingState.failed);
    expect(chat.current.outbox.single.errorCode, 'FILE_NOT_FOUND');
  });

  test('a message whose file is not ready yet waits', () async {
    rig.api.answers[_send] = Answer.problem(409, 'FILE_NOT_READY');
    final chat = await rig.opened();

    await chat.send('c1', type: MessageType.text, text: 'with file');
    await pumpEventQueue();

    expect(chat.current.outbox.single.state, OutgoingState.checking);
  });

  test('too many messages wait instead of failing', () async {
    rig.api.answers[_send] = Answer.problem(429, 'RATE_LIMITED');
    final chat = await rig.opened();

    await chat.send('c1', type: MessageType.text, text: 'one');
    await chat.send('c1', type: MessageType.text, text: 'two');

    expect(chat.current.outbox.map((o) => o.state), [
      OutgoingState.waiting,
      OutgoingState.waiting,
    ]);
  });

  group('a large file', () {
    const large = 21 * 1024 * 1024;
    const create = 'POST /v1/file-uploads';
    const complete = 'POST /v1/files/f1/complete';

    setUp(() {
      rig.api.answers[create] = Answer({
        'file': stored('PENDING'),
        'uploadUrl': 'https://storage.example.com/up',
        'uploadExpiresAt': '2026-12-31T11:00:00Z',
      }, 201);
    });

    test('goes to a link of its own and is then completed', () async {
      final chat = await rig.opened();

      await sendFile(chat, attachment(size: large));

      expect(rig.storage.calls, ['PUT /up']);
      expect(rig.api.calls, containsAllInOrder([create, complete]));
      expect(chat.current.outbox.single.state, OutgoingState.checking);
      expect(chat.current.uploads, isEmpty);
    });

    test('is only completed again when that answer was lost', () async {
      rig.api.answers[complete] = Answer.problem(500, 'INTERNAL_ERROR');
      final chat = await rig.opened();
      await sendFile(chat, attachment(size: large));
      final item = chat.current.outbox.single;
      expect(item.state, OutgoingState.waiting);
      expect(item.isUploaded, isTrue);

      rig.api.answers.remove(complete);
      await chat.retry(item.clientMessageId);
      await pumpEventQueue(times: 100);

      expect(rig.storage.calls, hasLength(1));
      expect(rig.api.calls.where((c) => c == create), hasLength(1));
      expect(chat.current.outbox.single.state, OutgoingState.checking);
    });

    test('starts again without leaving the half upload behind', () async {
      rig.storage.answers['PUT /up'] = const Answer(null, 500);
      final chat = await rig.opened();
      await sendFile(chat, attachment(size: large));
      final item = chat.current.outbox.single;
      expect(item.uploadId, 'f1');

      rig.storage.answers.clear();
      await chat.retry(item.clientMessageId);
      await pumpEventQueue(times: 100);

      expect(rig.api.calls, contains('DELETE /v1/files/f1'));
      expect(rig.storage.calls, hasLength(2));
    });

    test('that is discarded is deleted at the server too', () async {
      rig.storage.answers['PUT /up'] = const Answer(null, 500);
      final chat = await rig.opened();
      final file = attachment(size: large);
      await sendFile(chat, file);

      await chat.discard(chat.current.outbox.single.clientMessageId);
      await pumpEventQueue();

      expect(chat.current.outbox, isEmpty);
      expect(rig.api.calls.last, 'DELETE /v1/files/f1');
      expect(File(file.path).existsSync(), isFalse);
    });
  });

  test('removing a conversation forgets what waited for it', () async {
    rig.api.answers[_send] = Answer.problem(429, 'RATE_LIMITED');
    final chat = await rig.opened();
    await chat.send('c1', type: MessageType.text, text: 'one');

    chat.remove('c1');

    expect(chat.current.outbox, isEmpty);
    expect(chat.current.conversations, isEmpty);
  });
}
