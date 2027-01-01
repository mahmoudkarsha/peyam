import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';

Map<String, dynamic>? _object(Object? value) =>
    value is Map ? value.cast<String, dynamic>() : null;

/// A `Person` of the contract.
Person personOf(Map<String, dynamic> json) => Person(
  userId: '${json['userId']}',
  name: '${json['name']}',
  handle: json['handle'] as String?,
  pictureFileId: json['pictureFileId'] as String?,
);

/// A `CallRoute` of the contract.
CallRoute routeOf(Object? value) =>
    '$value' == 'MEDIA_SERVER' ? CallRoute.mediaServer : CallRoute.direct;

/// A `Call` of the contract.
Call callOf(Map<String, dynamic> json) => Call(
  id: '${json['id']}',
  conversationId: '${json['conversationId']}',
  conversationName: json['conversationName'] as String?,
  route: routeOf(json['route']),
  video: json['video'] == true,
  recorded: json['recorded'] == true,
  startedBy: personOf(_object(json['startedBy']) ?? const {}),
  participants: [
    for (final person in json['participants'] as List? ?? const <Object>[])
      personOf(_object(person) ?? const {}),
  ],
  isRingingForMe: '${json['myState']}' == 'RINGING',
  offer: json['offer'] as String?,
);

/// A `PastCall` of the contract.
PastCall pastCallOf(Map<String, dynamic> json) {
  final call = _object(json['call']) ?? const <String, dynamic>{};
  final conversation =
      _object(json['conversation']) ?? const <String, dynamic>{};
  final other = _object(conversation['otherMember']);
  return PastCall(
    id: '${json['id']}',
    endedAt:
        DateTime.tryParse('${json['endedAt']}') ??
        DateTime.fromMillisecondsSinceEpoch(0),
    startedBy: personOf(_object(json['startedBy']) ?? const {}),
    record: CallRecord(
      video: call['video'] == true,
      missed: call['outcome'] == 'MISSED',
      duration: Duration(
        seconds: (call['durationSeconds'] as num?)?.toInt() ?? 0,
      ),
      recorded: call['recorded'] == true,
    ),
    conversationId: '${conversation['id']}',
    type:
        ConversationType.values.asNameMap()['${conversation['type']}'
            .toLowerCase()] ??
        ConversationType.group,
    name: conversation['name'] as String?,
    otherMember: other == null ? null : personOf(other),
  );
}

/// A `CallEndReason` of the contract; one of a newer API ends the call too.
CallEndReason endReasonOf(Object? value) => switch ('$value') {
  'REJECTED' => CallEndReason.rejected,
  'NO_ANSWER' => CallEndReason.noAnswer,
  'ANSWERED_ELSEWHERE' => CallEndReason.answeredElsewhere,
  'FAILED' => CallEndReason.failed,
  'ENDED_BY_MODERATOR' => CallEndReason.endedByModerator,
  'REMOVED' => CallEndReason.removed,
  _ => CallEndReason.ended,
};
