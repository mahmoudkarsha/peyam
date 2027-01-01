// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'call_connection.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CallConnection _$CallConnectionFromJson(Map<String, dynamic> json) =>
    $checkedCreate('CallConnection', json, ($checkedConvert) {
      $checkKeys(
        json,
        requiredKeys: const [
          'callId',
          'conversationId',
          'route',
          'video',
          'recorded',
        ],
      );
      final val = CallConnection(
        callId: $checkedConvert('callId', (v) => v as String),
        conversationId: $checkedConvert('conversationId', (v) => v as String),
        route: $checkedConvert(
          'route',
          (v) => $enumDecode(
            _$CallRouteEnumMap,
            v,
            unknownValue: CallRoute.unknownDefaultOpenApi,
          ),
        ),
        video: $checkedConvert('video', (v) => v as bool),
        recorded: $checkedConvert('recorded', (v) => v as bool),
        mediaServer: $checkedConvert(
          'mediaServer',
          (v) => v == null
              ? null
              : MediaServerAccess.fromJson(v as Map<String, dynamic>),
        ),
      );
      return val;
    });

Map<String, dynamic> _$CallConnectionToJson(CallConnection instance) =>
    <String, dynamic>{
      'callId': instance.callId,
      'conversationId': instance.conversationId,
      'route': _$CallRouteEnumMap[instance.route]!,
      'video': instance.video,
      'recorded': instance.recorded,
      'mediaServer': ?instance.mediaServer?.toJson(),
    };

const _$CallRouteEnumMap = {
  CallRoute.DIRECT: 'DIRECT',
  CallRoute.MEDIA_SERVER: 'MEDIA_SERVER',
  CallRoute.unknownDefaultOpenApi: 'unknown_default_open_api',
};
