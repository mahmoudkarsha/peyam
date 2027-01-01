import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/domain/models/chat.dart';

import '../../testing/chats.dart';

Outgoing _waiting() => Outgoing(
  clientMessageId: 'w1',
  conversationId: 'c1',
  type: MessageType.file,
  createdAt: DateTime(2026, 12, 31),
  text: 'Report',
  file: Attachment(
    path: 'a.pdf',
    name: 'a.pdf',
    contentType: 'application/pdf',
    sizeBytes: 5,
  ),
  replyToId: 'c1-m1',
);

void main() {
  test('an upload keeps the message and remembers how far it came', () {
    final sending = _waiting().withUpload(
      key: 'key-1',
      id: 'up-1',
      isUploaded: true,
    );

    expect(sending.uploadKey, 'key-1');
    expect(sending.uploadId, 'up-1');
    expect(sending.isUploaded, isTrue);
    expect(sending.text, 'Report');
    expect(sending.replyToId, 'c1-m1');
    expect(sending.file!.name, 'a.pdf');
  });

  test('a forgotten upload leaves no trace', () {
    final again = _waiting().withUpload(key: 'key-1', id: 'up-1').withUpload();

    expect(again.uploadKey, isNull);
    expect(again.uploadId, isNull);
    expect(again.isUploaded, isFalse);
  });

  test('a new state keeps the upload and takes the refusal', () {
    final failed = _waiting()
        .withUpload(key: 'key-1', id: 'up-1')
        .copyWith(state: OutgoingState.failed, errorCode: 'FILE_REJECTED');

    expect(failed.state, OutgoingState.failed);
    expect(failed.errorCode, 'FILE_REJECTED');
    expect(failed.uploadId, 'up-1');
    expect(failed.type, MessageType.file);
  });

  test('a direct conversation is named after the other one', () {
    final direct = testDirect();

    expect(direct.title, 'Aram Qadir');
    expect(direct.canManage, isFalse);
    expect(direct.canWrite, isTrue);
  });

  test('only admins write in a channel and manage a group', () {
    final channel = testGroup(
      type: ConversationType.channel,
      role: ConversationRole.member,
    );

    expect(channel.canWrite, isFalse);
    expect(channel.canManage, isFalse);
    expect(testGroup().canManage, isTrue);
    expect(testGroup().picture, isNull);
  });

  test('a changed conversation keeps who and what it is', () {
    final read = testDirect().copyWith(unreadCount: 0, myReadNumber: 3);

    expect(read.unreadCount, 0);
    expect(read.myReadNumber, 3);
    expect(read.title, 'Aram Qadir');
    expect(read.lastNumber, 3);
  });

  test('a loaded history forgets that the last try failed', () {
    final failed = History().copyWith(failed: true);
    final loaded = failed.copyWith(isLoaded: true, messages: [testMessage(1)]);

    expect(failed.failed, isTrue);
    expect(loaded.failed, isFalse);
    expect(loaded.messages.single.isDeleted, isFalse);
  });

  test('the unread messages of all conversations are added up', () {
    final chats = ChatSnapshot(conversations: [testDirect(), testGroup()])
        .copyWith(isConnected: true);

    expect(chats.unreadCount, 122);
    expect(chats.conversation('c2')!.memberCount, 12);
    expect(chats.conversation('gone'), isNull);
  });

  test('records of calls, quotes and notices keep what was said', () {
    final record = CallRecord(
      video: true,
      missed: true,
      duration: Duration.zero,
      recorded: false,
    );
    final quote = Quote(id: 'q', type: MessageType.text, text: 'Hi');
    final member = ConversationMember(
      person: aram,
      role: ConversationRole.admin,
    );
    final poke = Poked('c1', aram);
    final profile = MemberProfile(bio: 'Bio');

    expect((record.video, record.missed), (true, true));
    expect((quote.sender, quote.text), (null, 'Hi'));
    expect(member.role, ConversationRole.admin);
    expect((poke.conversationId, poke.person.name), ('c1', 'Aram Qadir'));
    expect((profile.isOnline, profile.bio), (false, 'Bio'));
    expect(FileRefused(), isA<ChatNotice>());
  });
}
