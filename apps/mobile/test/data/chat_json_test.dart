import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/chat/chat_json.dart';
import 'package:mobile/domain/models/chat.dart';

import '../../testing/chats.dart';

void main() {
  test('what is kept on the phone reads back the same', () {
    final chats = testChats();
    for (final message in chats.histories['c1']!.messages) {
      final back = messageFrom(messageJson(message));

      expect(messageJson(back), messageJson(message));
      expect(back.file?.sizeBytes, message.file?.sizeBytes);
      expect(back.call?.duration, message.call?.duration);
      expect(back.replyTo?.sender?.name, message.replyTo?.sender?.name);
      expect(back.deletedAt, message.deletedAt);
    }
    for (final conversation in chats.conversations) {
      final back = conversationFrom(conversationJson(conversation));

      expect(back.title, conversation.title);
      expect(back.type, conversation.type);
      expect(back.unreadCount, conversation.unreadCount);
      expect(back.lastMessage?.text, conversation.lastMessage?.text);
    }
  });

  test('a waiting message reads back with its file and upload', () {
    final item = Outgoing(
      clientMessageId: 'w1',
      conversationId: 'c1',
      type: MessageType.file,
      createdAt: DateTime(2026, 12, 31, 11),
      file: const Attachment(
        path: '/cache/a.pdf',
        name: 'a.pdf',
        contentType: 'application/pdf',
        sizeBytes: 7,
      ),
      replyToId: 'm1',
      state: OutgoingState.sending,
      uploadKey: 'key',
      uploadId: 'f1',
      isUploaded: true,
    );

    final back = outgoingFrom(outgoingJson(item));

    // What was on its way when the app closed goes out again.
    expect(back.state, OutgoingState.waiting);
    expect(back.file!.path, '/cache/a.pdf');
    expect(back.file!.sizeBytes, 7);
    expect(back.replyToId, 'm1');
    expect(back.uploadId, 'f1');
    expect(back.isUploaded, isTrue);
  });

  test('values of a newer server do not break the reading', () {
    final message = messageFrom({
      'id': 'm1',
      'type': 'HOLOGRAM',
      'createdAt': 'not a time',
    });
    final conversation = conversationFrom({'id': 'c1', 'type': 'FORUM'});

    expect(message.type, MessageType.unknown);
    expect(message.sender.name, isEmpty);
    expect(message.number, 0);
    expect(message.createdAt, DateTime.fromMillisecondsSinceEpoch(0));
    expect(conversation.type, ConversationType.group);
    expect(conversation.myRole, ConversationRole.member);
  });
}
