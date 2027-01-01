import 'package:mobile/domain/models/chat.dart';

/// A JSON object. The API, the live connection and the phone's own document
/// have the same form, so there is one reader for all three.
typedef Json = Map<String, dynamic>;

Json? _object(Object? value) =>
    value is Map ? value.cast<String, dynamic>() : null;

DateTime _time(Object? value) =>
    DateTime.tryParse('$value') ?? DateTime.fromMillisecondsSinceEpoch(0);

DateTime? _optionalTime(Object? value) =>
    value == null ? null : DateTime.tryParse('$value');

int _number(Object? value) => value is num ? value.toInt() : 0;

T _value<T extends Enum>(List<T> values, Object? name, T fallback) =>
    values.asNameMap()['$name'.toLowerCase()] ?? fallback;

/// A `Person`.
Person personFrom(Json json) => Person(
  userId: '${json['userId']}',
  name: json['name'] as String? ?? '',
  handle: json['handle'] as String?,
  pictureFileId: json['pictureFileId'] as String?,
);

/// The other way round.
Json personJson(Person person) => {
  'userId': person.userId,
  'name': person.name,
  'handle': ?person.handle,
  'pictureFileId': ?person.pictureFileId,
};

/// A `Message`.
Message messageFrom(Json json) {
  final file = _object(json['file']);
  final call = _object(json['call']);
  final quote = _object(json['replyTo']);
  final sender = _object(quote?['sender']);
  return Message(
    id: '${json['id']}',
    clientMessageId: '${json['clientMessageId']}',
    conversationId: '${json['conversationId']}',
    number: _number(json['number']),
    sender: personFrom(_object(json['sender']) ?? {}),
    type: _value(MessageType.values, json['type'], MessageType.unknown),
    createdAt: _time(json['createdAt']),
    text: json['text'] as String?,
    file: file == null
        ? null
        : FileRef(
            id: '${file['id']}',
            name: file['name'] as String? ?? '',
            contentType: file['contentType'] as String? ?? '',
            sizeBytes: _number(file['sizeBytes']),
          ),
    call: call == null
        ? null
        : CallRecord(
            video: call['video'] == true,
            missed: call['outcome'] == 'MISSED',
            duration: Duration(seconds: _number(call['durationSeconds'])),
            recorded: call['recorded'] == true,
          ),
    replyTo: quote == null
        ? null
        : Quote(
            id: '${quote['id']}',
            type: _value(
              MessageType.values,
              quote['type'],
              MessageType.unknown,
            ),
            sender: sender == null ? null : personFrom(sender),
            text: quote['text'] as String?,
          ),
    editedAt: _optionalTime(json['editedAt']),
    deletedAt: _optionalTime(json['deletedAt']),
  );
}

/// The other way round.
Json messageJson(Message message) => {
  'id': message.id,
  'clientMessageId': message.clientMessageId,
  'conversationId': message.conversationId,
  'number': message.number,
  'sender': personJson(message.sender),
  'type': message.type.name.toUpperCase(),
  'createdAt': message.createdAt.toIso8601String(),
  'text': ?message.text,
  if (message.file case final file?)
    'file': {
      'id': file.id,
      'name': file.name,
      'contentType': file.contentType,
      'sizeBytes': file.sizeBytes,
    },
  if (message.call case final call?)
    'call': {
      'video': call.video,
      'outcome': call.missed ? 'MISSED' : 'COMPLETED',
      'durationSeconds': call.duration.inSeconds,
      'recorded': call.recorded,
    },
  if (message.replyTo case final quote?)
    'replyTo': {
      'id': quote.id,
      'type': quote.type.name.toUpperCase(),
      if (quote.sender case final sender?) 'sender': personJson(sender),
      'text': ?quote.text,
    },
  'editedAt': ?message.editedAt?.toIso8601String(),
  'deletedAt': ?message.deletedAt?.toIso8601String(),
};

/// A `Conversation`.
Conversation conversationFrom(Json json) {
  final other = _object(json['otherMember']);
  final last = _object(json['lastMessage']);
  return Conversation(
    id: '${json['id']}',
    type: _value(ConversationType.values, json['type'], ConversationType.group),
    myRole: _value(
      ConversationRole.values,
      json['myRole'],
      ConversationRole.member,
    ),
    memberCount: _number(json['memberCount']),
    lastNumber: _number(json['lastNumber']),
    unreadCount: _number(json['unreadCount']),
    lastActivityAt: _time(json['lastActivityAt']),
    name: json['name'] as String?,
    pictureFileId: json['pictureFileId'] as String?,
    otherMember: other == null ? null : personFrom(other),
    lastMessage: last == null ? null : messageFrom(last),
    myDeliveredNumber: _number(json['myDeliveredNumber']),
    myReadNumber: _number(json['myReadNumber']),
    deliveredToAllNumber: (json['deliveredToAllNumber'] as num?)?.toInt(),
    readByAllNumber: (json['readByAllNumber'] as num?)?.toInt(),
  );
}

/// The other way round.
Json conversationJson(Conversation conversation) => {
  'id': conversation.id,
  'type': conversation.type.name.toUpperCase(),
  'myRole': conversation.myRole.name.toUpperCase(),
  'memberCount': conversation.memberCount,
  'lastNumber': conversation.lastNumber,
  'unreadCount': conversation.unreadCount,
  'lastActivityAt': conversation.lastActivityAt.toIso8601String(),
  'name': ?conversation.name,
  'pictureFileId': ?conversation.pictureFileId,
  if (conversation.otherMember case final other?)
    'otherMember': personJson(other),
  if (conversation.lastMessage case final last?)
    'lastMessage': messageJson(last),
  'myDeliveredNumber': conversation.myDeliveredNumber,
  'myReadNumber': conversation.myReadNumber,
  'deliveredToAllNumber': ?conversation.deliveredToAllNumber,
  'readByAllNumber': ?conversation.readByAllNumber,
};

/// A message that waits, as the phone keeps it.
Outgoing outgoingFrom(Json json) {
  final file = _object(json['file']);
  final state = _value(
    OutgoingState.values,
    json['state'],
    OutgoingState.waiting,
  );
  return Outgoing(
    clientMessageId: '${json['clientMessageId']}',
    conversationId: '${json['conversationId']}',
    type: _value(MessageType.values, json['type'], MessageType.text),
    createdAt: _time(json['createdAt']),
    // What was on its way when the app closed goes out again.
    state: state == OutgoingState.sending ? OutgoingState.waiting : state,
    text: json['text'] as String?,
    file: file == null
        ? null
        : Attachment(
            path: '${file['path']}',
            name: '${file['name']}',
            contentType: '${file['contentType']}',
            sizeBytes: _number(file['sizeBytes']),
          ),
    replyToId: json['replyToId'] as String?,
    fileId: json['fileId'] as String?,
    errorCode: json['errorCode'] as String?,
    uploadKey: json['uploadKey'] as String?,
    uploadId: json['uploadId'] as String?,
    isUploaded: json['isUploaded'] == true,
  );
}

/// The other way round.
Json outgoingJson(Outgoing item) => {
  'clientMessageId': item.clientMessageId,
  'conversationId': item.conversationId,
  'type': item.type.name,
  'createdAt': item.createdAt.toIso8601String(),
  'state': item.state.name,
  'text': ?item.text,
  if (item.file case final file?)
    'file': {
      'path': file.path,
      'name': file.name,
      'contentType': file.contentType,
      'sizeBytes': file.sizeBytes,
    },
  'replyToId': ?item.replyToId,
  'fileId': ?item.fileId,
  'errorCode': ?item.errorCode,
  'uploadKey': ?item.uploadKey,
  'uploadId': ?item.uploadId,
  if (item.isUploaded) 'isUploaded': true,
};
