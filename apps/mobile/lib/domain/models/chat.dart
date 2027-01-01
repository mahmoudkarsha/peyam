/// A person as every answer of the API names them.
class Person {
  /// Enough to draw somebody.
  const Person({
    required this.userId,
    required this.name,
    this.handle,
    this.pictureFileId,
  });

  /// Their ID.
  final String userId;

  /// Their name.
  final String name;

  /// The short name in the organization.
  final String? handle;

  /// Their picture, if they have one.
  final String? pictureFileId;
}

/// What kind of conversation it is.
enum ConversationType {
  /// Between two people.
  direct,

  /// Everybody writes.
  group,

  /// Only admins write.
  channel,
}

/// The role in a conversation.
enum ConversationRole {
  /// Manages it.
  admin,

  /// Everybody else.
  member,
}

/// What a message holds.
enum MessageType {
  /// Only text.
  text,

  /// Any file.
  file,

  /// A photo.
  image,

  /// A sound file.
  audio,

  /// A voice note.
  voice,

  /// A video.
  video,

  /// A thumbs up.
  like,

  /// What is left of a call.
  call,

  /// A type of a newer API.
  unknown,
}

/// A file that a message carries.
class FileRef {
  /// Made from the message.
  const FileRef({
    required this.id,
    required this.name,
    required this.contentType,
    required this.sizeBytes,
  });

  /// Its ID.
  final String id;

  /// Its name.
  final String name;

  /// What it is.
  final String contentType;

  /// Its size.
  final int sizeBytes;
}

/// What a message tells of a call.
class CallRecord {
  /// Made from the message.
  const CallRecord({
    required this.video,
    required this.missed,
    required this.duration,
    required this.recorded,
  });

  /// With camera.
  final bool video;

  /// Nobody answered.
  final bool missed;

  /// How long it took.
  final Duration duration;

  /// It was recorded. The recording is never reached from here.
  final bool recorded;
}

/// The message that another one answers.
class Quote {
  /// Without sender and text when it was deleted or is older than the reader.
  const Quote({required this.id, required this.type, this.sender, this.text});

  /// Its ID.
  final String id;

  /// Its type.
  final MessageType type;

  /// Who wrote it.
  final Person? sender;

  /// The first part of its text.
  final String? text;
}

/// A stored message.
class Message {
  /// Made by the chat repository.
  const Message({
    required this.id,
    required this.clientMessageId,
    required this.conversationId,
    required this.number,
    required this.sender,
    required this.type,
    required this.createdAt,
    this.text,
    this.file,
    this.call,
    this.replyTo,
    this.editedAt,
    this.deletedAt,
  });

  /// Its ID.
  final String id;

  /// What the sender's app called it.
  final String clientMessageId;

  /// Where it is.
  final String conversationId;

  /// Its place: 1, 2, 3 without gaps.
  final int number;

  /// Who wrote it.
  final Person sender;

  /// What it holds.
  final MessageType type;

  /// When it was sent.
  final DateTime createdAt;

  /// The text, if any.
  final String? text;

  /// The file, if any.
  final FileRef? file;

  /// The call, for [MessageType.call].
  final CallRecord? call;

  /// The message that it answers.
  final Quote? replyTo;

  /// When the sender changed the text.
  final DateTime? editedAt;

  /// When it was deleted; text and file are gone.
  final DateTime? deletedAt;

  /// It was deleted.
  bool get isDeleted => deletedAt != null;
}

/// One conversation as the signed-in person sees it.
class Conversation {
  /// Made by the chat repository.
  const Conversation({
    required this.id,
    required this.type,
    required this.myRole,
    required this.memberCount,
    required this.lastNumber,
    required this.unreadCount,
    required this.lastActivityAt,
    this.name,
    this.pictureFileId,
    this.otherMember,
    this.lastMessage,
    this.myDeliveredNumber = 0,
    this.myReadNumber = 0,
    this.deliveredToAllNumber,
    this.readByAllNumber,
  });

  /// Its ID.
  final String id;

  /// Its kind.
  final ConversationType type;

  /// The own role.
  final ConversationRole myRole;

  /// How many are in it.
  final int memberCount;

  /// The number of the newest message.
  final int lastNumber;

  /// How many the person hasn't read.
  final int unreadCount;

  /// What the list is sorted by.
  final DateTime lastActivityAt;

  /// The name of a group or channel.
  final String? name;

  /// The picture of a group or channel.
  final String? pictureFileId;

  /// The other one of a direct conversation.
  final Person? otherMember;

  /// The newest message.
  final Message? lastMessage;

  /// How far the person's devices got.
  final int myDeliveredNumber;

  /// How far the person read.
  final int myReadNumber;

  /// Up to here all others got them; null in very large conversations.
  final int? deliveredToAllNumber;

  /// Up to here all others read them.
  final int? readByAllNumber;

  /// What it is called.
  String get title => otherMember?.name ?? name ?? '';

  /// Its picture.
  String? get picture => otherMember?.pictureFileId ?? pictureFileId;

  /// Only admins write in a channel.
  bool get canWrite =>
      type != ConversationType.channel || myRole == ConversationRole.admin;

  /// Admins of a group or channel manage it.
  bool get canManage =>
      type != ConversationType.direct && myRole == ConversationRole.admin;

  /// A copy with other numbers.
  Conversation copyWith({
    int? lastNumber,
    int? unreadCount,
    DateTime? lastActivityAt,
    Message? lastMessage,
    int? myDeliveredNumber,
    int? myReadNumber,
    int? deliveredToAllNumber,
    int? readByAllNumber,
  }) => Conversation(
    id: id,
    type: type,
    myRole: myRole,
    memberCount: memberCount,
    name: name,
    pictureFileId: pictureFileId,
    otherMember: otherMember,
    lastNumber: lastNumber ?? this.lastNumber,
    unreadCount: unreadCount ?? this.unreadCount,
    lastActivityAt: lastActivityAt ?? this.lastActivityAt,
    lastMessage: lastMessage ?? this.lastMessage,
    myDeliveredNumber: myDeliveredNumber ?? this.myDeliveredNumber,
    myReadNumber: myReadNumber ?? this.myReadNumber,
    deliveredToAllNumber: deliveredToAllNumber ?? this.deliveredToAllNumber,
    readByAllNumber: readByAllNumber ?? this.readByAllNumber,
  );
}

/// Somebody in a conversation.
class ConversationMember {
  /// Made by the conversation repository.
  const ConversationMember({required this.person, required this.role});

  /// Who.
  final Person person;

  /// What they may there.
  final ConversationRole role;
}

/// What every member may see of another one.
class MemberProfile {
  /// Made by the conversation repository.
  const MemberProfile({this.bio, this.isOnline = false, this.lastSeen});

  /// What they say about themselves.
  final String? bio;

  /// Whether they were online when it was asked.
  final bool isOnline;

  /// When they were last there.
  final DateTime? lastSeen;
}

/// A file that the person wants to send.
class Attachment {
  /// [path] is a file on the phone.
  const Attachment({
    required this.path,
    required this.name,
    required this.contentType,
    required this.sizeBytes,
  });

  /// Where it is.
  final String path;

  /// Its name.
  final String name;

  /// What it is.
  final String contentType;

  /// Its size.
  final int sizeBytes;
}

/// Where a waiting message is.
enum OutgoingState {
  /// Waits for the connection, or its turn.
  waiting,

  /// Goes out now.
  sending,

  /// Its file is checked for viruses.
  checking,

  /// The API refused it.
  failed,
}

/// A message that hasn't reached the API yet.
class Outgoing {
  /// Made by the chat repository.
  const Outgoing({
    required this.clientMessageId,
    required this.conversationId,
    required this.type,
    required this.createdAt,
    this.state = OutgoingState.waiting,
    this.text,
    this.file,
    this.replyToId,
    this.fileId,
    this.errorCode,
    this.uploadKey,
    this.uploadId,
    this.isUploaded = false,
  });

  /// The `Idempotency-Key` of the upload of a large file.
  final String? uploadKey;

  /// The upload of a large file that was begun.
  final String? uploadId;

  /// The content of that upload was sent.
  final bool isUploaded;

  /// A copy with another upload; without arguments, with none.
  Outgoing withUpload({String? key, String? id, bool isUploaded = false}) =>
      Outgoing(
        clientMessageId: clientMessageId,
        conversationId: conversationId,
        type: type,
        createdAt: createdAt,
        state: state,
        text: text,
        file: file,
        replyToId: replyToId,
        fileId: fileId,
        errorCode: errorCode,
        uploadKey: key,
        uploadId: id,
        isUploaded: isUploaded,
      );

  /// The same for every try, so the API stores it once.
  final String clientMessageId;

  /// Where it goes.
  final String conversationId;

  /// What it holds.
  final MessageType type;

  /// When the person sent it.
  final DateTime createdAt;

  /// Where it is.
  final OutgoingState state;

  /// The text.
  final String? text;

  /// The file on the phone.
  final Attachment? file;

  /// The message that it answers.
  final String? replyToId;

  /// The uploaded file.
  final String? fileId;

  /// Why it failed.
  final String? errorCode;

  /// A copy with another state.
  Outgoing copyWith({
    required OutgoingState state,
    String? fileId,
    String? errorCode,
    MessageType? type,
  }) => Outgoing(
    clientMessageId: clientMessageId,
    conversationId: conversationId,
    type: type ?? this.type,
    createdAt: createdAt,
    state: state,
    text: text,
    file: file,
    replyToId: replyToId,
    fileId: fileId ?? this.fileId,
    errorCode: errorCode,
    uploadKey: uploadKey,
    uploadId: uploadId,
    isUploaded: isUploaded,
  );
}

/// The messages of one conversation that are on the phone.
class History {
  /// The lowest number first.
  const History({
    this.messages = const [],
    this.hasMore = false,
    this.isLoading = false,
    this.isLoaded = false,
    this.failed = false,
  });

  /// Without gaps between the first and the last one.
  final List<Message> messages;

  /// There are older ones at the API.
  final bool hasMore;

  /// They are being loaded.
  final bool isLoading;

  /// They were loaded at least once.
  final bool isLoaded;

  /// The last try to load didn't work.
  final bool failed;

  /// A copy.
  History copyWith({
    List<Message>? messages,
    bool? hasMore,
    bool? isLoading,
    bool? isLoaded,
    bool failed = false,
  }) => History(
    messages: messages ?? this.messages,
    hasMore: hasMore ?? this.hasMore,
    isLoading: isLoading ?? this.isLoading,
    isLoaded: isLoaded ?? this.isLoaded,
    failed: failed,
  );
}

/// Everything that the chat screens show.
class ChatSnapshot {
  /// The newest conversation first.
  const ChatSnapshot({
    this.conversations = const [],
    this.histories = const {},
    this.outbox = const [],
    this.uploads = const {},
    this.typing = const {},
    this.online = const {},
    this.lastSeen = const {},
    this.isConnected = false,
    this.isLoaded = false,
    this.loadFailed = false,
  });

  /// All conversations.
  final List<Conversation> conversations;

  /// By conversation ID.
  final Map<String, History> histories;

  /// What waits to be sent, in the order of the person.
  final List<Outgoing> outbox;

  /// How much of a file is sent, 0 to 1, by the ID of its waiting message.
  /// Only while it goes out.
  final Map<String, double> uploads;

  /// Who writes, by conversation ID.
  final Map<String, List<Person>> typing;

  /// The IDs of who is online.
  final Set<String> online;

  /// When somebody offline was last there.
  final Map<String, DateTime> lastSeen;

  /// The live connection is up.
  final bool isConnected;

  /// There is a list, from the phone or the API.
  final bool isLoaded;

  /// There is no list, and it couldn't be loaded.
  final bool loadFailed;

  /// The conversation with this ID.
  Conversation? conversation(String id) =>
      conversations.where((c) => c.id == id).firstOrNull;

  /// The unread messages of all conversations.
  int get unreadCount => conversations.fold(0, (sum, c) => sum + c.unreadCount);

  /// A copy.
  ChatSnapshot copyWith({
    List<Conversation>? conversations,
    Map<String, History>? histories,
    List<Outgoing>? outbox,
    Map<String, double>? uploads,
    Map<String, List<Person>>? typing,
    Set<String>? online,
    Map<String, DateTime>? lastSeen,
    bool? isConnected,
    bool? isLoaded,
    bool? loadFailed,
  }) => ChatSnapshot(
    conversations: conversations ?? this.conversations,
    histories: histories ?? this.histories,
    outbox: outbox ?? this.outbox,
    uploads: uploads ?? this.uploads,
    typing: typing ?? this.typing,
    online: online ?? this.online,
    lastSeen: lastSeen ?? this.lastSeen,
    isConnected: isConnected ?? this.isConnected,
    isLoaded: isLoaded ?? this.isLoaded,
    loadFailed: loadFailed ?? this.loadFailed,
  );
}

/// Something that happened that the person should hear of once.
sealed class ChatNotice {
  const ChatNotice();
}

/// Somebody asks for attention.
final class Poked extends ChatNotice {
  /// In their direct conversation.
  const Poked(this.conversationId, this.person);

  /// Where.
  final String conversationId;

  /// Who.
  final Person person;
}

/// A file wasn't accepted.
final class FileRefused extends ChatNotice {
  /// Without the reason, on purpose.
  const FileRefused();
}
