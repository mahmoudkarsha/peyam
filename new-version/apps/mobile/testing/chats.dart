import 'package:mobile/domain/models/chat.dart';

/// The signed-in person of `testMe()`.
const me = Person(userId: 'user-1', name: 'Sara', handle: 'sara');

/// Somebody else.
const aram = Person(userId: 'user-2', name: 'Aram Qadir', handle: 'aram');

/// A message of a conversation.
Message testMessage(
  int number, {
  String conversationId = 'c1',
  Person sender = aram,
  String? text = 'Silav',
  MessageType type = MessageType.text,
  FileRef? file,
  Quote? replyTo,
  CallRecord? call,
  DateTime? deletedAt,
  String? clientMessageId,
}) => Message(
  id: '$conversationId-m$number',
  clientMessageId: clientMessageId ?? 'k$number',
  conversationId: conversationId,
  number: number,
  sender: sender,
  type: type,
  createdAt: DateTime(2026, 12, 31, 10, number % 60),
  text: text,
  file: file,
  replyTo: replyTo,
  call: call,
  deletedAt: deletedAt,
);

/// A direct conversation with [aram].
Conversation testDirect({int unread = 2}) => Conversation(
  id: 'c1',
  type: ConversationType.direct,
  myRole: ConversationRole.member,
  memberCount: 2,
  lastNumber: 3,
  unreadCount: unread,
  lastActivityAt: DateTime(2026, 12, 31, 10, 3),
  otherMember: aram,
  lastMessage: testMessage(3),
);

/// A group that [me] manages.
Conversation testGroup({
  ConversationType type = ConversationType.group,
  ConversationRole role = ConversationRole.admin,
}) => Conversation(
  id: 'c2',
  type: type,
  name: 'A group with a rather long name that must be cut',
  myRole: role,
  memberCount: 12,
  lastNumber: 9,
  unreadCount: 120,
  lastActivityAt: DateTime(2025),
);

/// Two conversations with messages of every kind.
ChatSnapshot testChats() => ChatSnapshot(
  conversations: [testDirect(), testGroup()],
  isLoaded: true,
  isConnected: true,
  online: {aram.userId},
  histories: {
    'c2': History(
      isLoaded: true,
      hasMore: true,
      messages: [
        testMessage(8, conversationId: 'c2'),
        testMessage(
          9,
          conversationId: 'c2',
          type: MessageType.like,
          text: null,
        ),
      ],
    ),
    'c1': History(
      isLoaded: true,
      messages: [
        testMessage(1, text: 'See https://example.com/a.'),
        testMessage(2, sender: me, text: 'مرحبا'),
        testMessage(
          3,
          replyTo: const Quote(
            id: 'c1-m2',
            type: MessageType.text,
            sender: me,
            text: 'Hello',
          ),
        ),
        testMessage(4, text: null, deletedAt: DateTime(2026, 12, 31)),
        testMessage(
          5,
          text: null,
          type: MessageType.file,
          file: const FileRef(
            id: 'f1',
            name: 'a report with a very long name.pdf',
            contentType: 'application/pdf',
            sizeBytes: 2500000,
          ),
        ),
        testMessage(
          6,
          text: null,
          type: MessageType.call,
          call: const CallRecord(
            video: false,
            missed: false,
            duration: Duration(seconds: 75),
            recorded: true,
          ),
        ),
        testMessage(
          7,
          sender: me,
          text: null,
          type: MessageType.voice,
          file: const FileRef(
            id: 'f2',
            name: 'voice.m4a',
            contentType: 'audio/mp4',
            sizeBytes: 100,
          ),
        ),
      ],
    ),
  },
  outbox: [
    Outgoing(
      clientMessageId: 'w1',
      conversationId: 'c1',
      type: MessageType.text,
      createdAt: DateTime(2026, 12, 31, 11),
      text: 'Waiting',
    ),
    Outgoing(
      clientMessageId: 'w2',
      conversationId: 'c1',
      type: MessageType.text,
      createdAt: DateTime(2026, 12, 31, 11),
      text: 'Refused',
      state: OutgoingState.failed,
      errorCode: 'CONVERSATION_READ_ONLY',
    ),
  ],
);
