// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'call.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Call _$CallFromJson(Map<String, dynamic> json) => $checkedCreate('Call', json, (
  $checkedConvert,
) {
  $checkKeys(
    json,
    requiredKeys: const [
      'id',
      'conversationId',
      'route',
      'status',
      'myState',
      'video',
      'recorded',
      'startedBy',
      'participants',
      'startedAt',
    ],
  );
  final val = Call(
    id: $checkedConvert('id', (v) => v as String),
    conversationId: $checkedConvert('conversationId', (v) => v as String),
    conversationName: $checkedConvert('conversationName', (v) => v as String?),
    route: $checkedConvert(
      'route',
      (v) => $enumDecode(
        _$CallRouteEnumMap,
        v,
        unknownValue: CallRoute.unknownDefaultOpenApi,
      ),
    ),
    status: $checkedConvert(
      'status',
      (v) => $enumDecode(
        _$CallStatusEnumMap,
        v,
        unknownValue: CallStatus.unknownDefaultOpenApi,
      ),
    ),
    myState: $checkedConvert(
      'myState',
      (v) => $enumDecode(
        _$MyCallStateEnumMap,
        v,
        unknownValue: MyCallState.unknownDefaultOpenApi,
      ),
    ),
    video: $checkedConvert('video', (v) => v as bool),
    recorded: $checkedConvert('recorded', (v) => v as bool),
    startedBy: $checkedConvert(
      'startedBy',
      (v) => Person.fromJson(v as Map<String, dynamic>),
    ),
    participants: $checkedConvert(
      'participants',
      (v) => (v as List<dynamic>)
          .map((e) => Person.fromJson(e as Map<String, dynamic>))
          .toList(),
    ),
    screenSharedByUserId: $checkedConvert(
      'screenSharedByUserId',
      (v) => v as String?,
    ),
    offer: $checkedConvert('offer', (v) => v as String?),
    startedAt: $checkedConvert('startedAt', (v) => DateTime.parse(v as String)),
  );
  return val;
});

Map<String, dynamic> _$CallToJson(Call instance) => <String, dynamic>{
  'id': instance.id,
  'conversationId': instance.conversationId,
  'conversationName': ?instance.conversationName,
  'route': _$CallRouteEnumMap[instance.route]!,
  'status': _$CallStatusEnumMap[instance.status]!,
  'myState': _$MyCallStateEnumMap[instance.myState]!,
  'video': instance.video,
  'recorded': instance.recorded,
  'startedBy': instance.startedBy.toJson(),
  'participants': instance.participants.map((e) => e.toJson()).toList(),
  'screenSharedByUserId': ?instance.screenSharedByUserId,
  'offer': ?instance.offer,
  'startedAt': instance.startedAt.toIso8601String(),
};

const _$CallRouteEnumMap = {
  CallRoute.DIRECT: 'DIRECT',
  CallRoute.MEDIA_SERVER: 'MEDIA_SERVER',
  CallRoute.unknownDefaultOpenApi: 'unknown_default_open_api',
};

const _$CallStatusEnumMap = {
  CallStatus.RINGING: 'RINGING',
  CallStatus.ONGOING: 'ONGOING',
  CallStatus.unknownDefaultOpenApi: 'unknown_default_open_api',
};

const _$MyCallStateEnumMap = {
  MyCallState.NONE: 'NONE',
  MyCallState.RINGING: 'RINGING',
  MyCallState.JOINED: 'JOINED',
  MyCallState.unknownDefaultOpenApi: 'unknown_default_open_api',
};
