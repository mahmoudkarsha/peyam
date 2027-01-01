// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'live_ticket.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LiveTicket _$LiveTicketFromJson(Map<String, dynamic> json) =>
    $checkedCreate('LiveTicket', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['url', 'ticket', 'expiresAt']);
      final val = LiveTicket(
        url: $checkedConvert('url', (v) => v as String),
        ticket: $checkedConvert('ticket', (v) => v as String),
        expiresAt: $checkedConvert(
          'expiresAt',
          (v) => DateTime.parse(v as String),
        ),
      );
      return val;
    });

Map<String, dynamic> _$LiveTicketToJson(LiveTicket instance) =>
    <String, dynamic>{
      'url': instance.url,
      'ticket': instance.ticket,
      'expiresAt': instance.expiresAt.toIso8601String(),
    };
