import 'package:sdk_api/src/generated/src/model/call.dart';
import 'package:sdk_api/src/generated/src/model/call_connection.dart';
import 'package:sdk_api/src/generated/src/model/call_list.dart';
import 'package:sdk_api/src/generated/src/model/call_mute.dart';
import 'package:sdk_api/src/generated/src/model/call_problem.dart';
import 'package:sdk_api/src/generated/src/model/change_list.dart';
import 'package:sdk_api/src/generated/src/model/conversation.dart';
import 'package:sdk_api/src/generated/src/model/conversation_changes.dart';
import 'package:sdk_api/src/generated/src/model/conversation_list.dart';
import 'package:sdk_api/src/generated/src/model/conversation_member.dart';
import 'package:sdk_api/src/generated/src/model/conversation_member_changes.dart';
import 'package:sdk_api/src/generated/src/model/conversation_member_list.dart';
import 'package:sdk_api/src/generated/src/model/conversation_receipt.dart';
import 'package:sdk_api/src/generated/src/model/exported_conversation.dart';
import 'package:sdk_api/src/generated/src/model/file_object.dart';
import 'package:sdk_api/src/generated/src/model/file_upload.dart';
import 'package:sdk_api/src/generated/src/model/file_with_links.dart';
import 'package:sdk_api/src/generated/src/model/live_ticket.dart';
import 'package:sdk_api/src/generated/src/model/media_server_access.dart';
import 'package:sdk_api/src/generated/src/model/member.dart';
import 'package:sdk_api/src/generated/src/model/member_changes.dart';
import 'package:sdk_api/src/generated/src/model/member_list.dart';
import 'package:sdk_api/src/generated/src/model/member_profile.dart';
import 'package:sdk_api/src/generated/src/model/member_profile_list.dart';
import 'package:sdk_api/src/generated/src/model/message.dart';
import 'package:sdk_api/src/generated/src/model/message_call.dart';
import 'package:sdk_api/src/generated/src/model/message_changes.dart';
import 'package:sdk_api/src/generated/src/model/message_file.dart';
import 'package:sdk_api/src/generated/src/model/message_history.dart';
import 'package:sdk_api/src/generated/src/model/message_quote.dart';
import 'package:sdk_api/src/generated/src/model/my_member_profile_changes.dart';
import 'package:sdk_api/src/generated/src/model/new_call.dart';
import 'package:sdk_api/src/generated/src/model/new_conversation.dart';
import 'package:sdk_api/src/generated/src/model/new_conversation_members.dart';
import 'package:sdk_api/src/generated/src/model/new_file_upload.dart';
import 'package:sdk_api/src/generated/src/model/new_member.dart';
import 'package:sdk_api/src/generated/src/model/new_message.dart';
import 'package:sdk_api/src/generated/src/model/new_push_device.dart';
import 'package:sdk_api/src/generated/src/model/new_push_subscription.dart';
import 'package:sdk_api/src/generated/src/model/new_push_subscription_keys.dart';
import 'package:sdk_api/src/generated/src/model/new_recording_link.dart';
import 'package:sdk_api/src/generated/src/model/organization_export_record.dart';
import 'package:sdk_api/src/generated/src/model/organization_export_record_organization.dart';
import 'package:sdk_api/src/generated/src/model/organization_overview.dart';
import 'package:sdk_api/src/generated/src/model/organization_settings.dart';
import 'package:sdk_api/src/generated/src/model/organization_settings_changes.dart';
import 'package:sdk_api/src/generated/src/model/organization_storage.dart';
import 'package:sdk_api/src/generated/src/model/person.dart';
import 'package:sdk_api/src/generated/src/model/plan_limit.dart';
import 'package:sdk_api/src/generated/src/model/plan_limit_problem.dart';
import 'package:sdk_api/src/generated/src/model/presence.dart';
import 'package:sdk_api/src/generated/src/model/presence_list.dart';
import 'package:sdk_api/src/generated/src/model/problem.dart';
import 'package:sdk_api/src/generated/src/model/problem_errors_inner.dart';
import 'package:sdk_api/src/generated/src/model/push_device.dart';
import 'package:sdk_api/src/generated/src/model/push_settings.dart';
import 'package:sdk_api/src/generated/src/model/push_subscription.dart';
import 'package:sdk_api/src/generated/src/model/receipt.dart';
import 'package:sdk_api/src/generated/src/model/recording.dart';
import 'package:sdk_api/src/generated/src/model/recording_access.dart';
import 'package:sdk_api/src/generated/src/model/recording_access_list.dart';
import 'package:sdk_api/src/generated/src/model/recording_link.dart';
import 'package:sdk_api/src/generated/src/model/recording_list.dart';
import 'package:sdk_api/src/generated/src/model/recording_notice.dart';
import 'package:sdk_api/src/generated/src/model/recording_notice_confirmation.dart';
import 'package:sdk_api/src/generated/src/model/relay_credentials.dart';
import 'package:sdk_api/src/generated/src/model/relay_server.dart';

final _regList = RegExp(r'^List<(.*)>$');
final _regSet = RegExp(r'^Set<(.*)>$');
final _regMap = RegExp(r'^Map<String,(.*)>$');

ReturnType deserialize<ReturnType, BaseType>(
  dynamic value,
  String targetType, {
  bool growable = true,
}) {
  switch (targetType) {
    case 'String':
      return '$value' as ReturnType;
    case 'int':
      return (value is int ? value : int.parse('$value')) as ReturnType;
    case 'bool':
      if (value is bool) {
        return value as ReturnType;
      }
      final valueString = '$value'.toLowerCase();
      return (valueString == 'true' || valueString == '1') as ReturnType;
    case 'double':
      return (value is double ? value : double.parse('$value')) as ReturnType;
    case 'Call':
      return Call.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'CallConnection':
      return CallConnection.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'CallList':
      return CallList.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'CallMute':
      return CallMute.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'CallProblem':
      return CallProblem.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'CallRoute':
    case 'CallSource':
    case 'CallStatus':
    case 'ChangeList':
      return ChangeList.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'Conversation':
      return Conversation.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'ConversationChanges':
      return ConversationChanges.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'ConversationList':
      return ConversationList.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'ConversationMember':
      return ConversationMember.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'ConversationMemberChanges':
      return ConversationMemberChanges.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'ConversationMemberList':
      return ConversationMemberList.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'ConversationReceipt':
      return ConversationReceipt.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'ConversationRole':
    case 'ConversationType':
    case 'ExportRecordKind':
    case 'ExportedConversation':
      return ExportedConversation.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'FileObject':
      return FileObject.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'FilePurpose':
    case 'FileRejectReason':
    case 'FileStatus':
    case 'FileUpload':
      return FileUpload.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'FileWithLinks':
      return FileWithLinks.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'LiveTicket':
      return LiveTicket.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'MediaServerAccess':
      return MediaServerAccess.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'Member':
      return Member.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'MemberChanges':
      return MemberChanges.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'MemberList':
      return MemberList.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'MemberProfile':
      return MemberProfile.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'MemberProfileList':
      return MemberProfileList.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'MemberRole':
    case 'Message':
      return Message.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'MessageCall':
      return MessageCall.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'MessageCallOutcome':
    case 'MessageChanges':
      return MessageChanges.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'MessageFile':
      return MessageFile.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'MessageHistory':
      return MessageHistory.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'MessageQuote':
      return MessageQuote.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'MessageType':
    case 'MyCallState':
    case 'MyMemberProfileChanges':
      return MyMemberProfileChanges.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'NewCall':
      return NewCall.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'NewConversation':
      return NewConversation.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'NewConversationMembers':
      return NewConversationMembers.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'NewConversationType':
    case 'NewFileUpload':
      return NewFileUpload.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'NewMember':
      return NewMember.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'NewMessage':
      return NewMessage.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'NewMessageType':
    case 'NewPushDevice':
      return NewPushDevice.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'NewPushSubscription':
      return NewPushSubscription.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'NewPushSubscriptionKeys':
      return NewPushSubscriptionKeys.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'NewRecordingLink':
      return NewRecordingLink.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'OrganizationExportRecord':
      return OrganizationExportRecord.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'OrganizationExportRecordOrganization':
      return OrganizationExportRecordOrganization.fromJson(
        value as Map<String, dynamic>,
      ) as ReturnType;
    case 'OrganizationOverview':
      return OrganizationOverview.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'OrganizationSettings':
      return OrganizationSettings.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'OrganizationSettingsChanges':
      return OrganizationSettingsChanges.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'OrganizationStorage':
      return OrganizationStorage.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'Person':
      return Person.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PhonePlatform':
    case 'PictureSize':
    case 'PlanLimit':
      return PlanLimit.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PlanLimitName':
    case 'PlanLimitProblem':
      return PlanLimitProblem.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'Presence':
      return Presence.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PresenceList':
      return PresenceList.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'Problem':
      return Problem.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'ProblemErrorsInner':
      return ProblemErrorsInner.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'PushDevice':
      return PushDevice.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PushSettings':
      return PushSettings.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PushSubscription':
      return PushSubscription.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'Receipt':
      return Receipt.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'Recording':
      return Recording.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'RecordingAccess':
      return RecordingAccess.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'RecordingAccessAction':
    case 'RecordingAccessList':
      return RecordingAccessList.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'RecordingLink':
      return RecordingLink.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'RecordingList':
      return RecordingList.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'RecordingNotice':
      return RecordingNotice.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'RecordingNoticeConfirmation':
      return RecordingNoticeConfirmation.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'RecordingNoticeStatus':
    case 'RecordingStatus':
    case 'RecordingUse':
    case 'RelayCredentials':
      return RelayCredentials.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'RelayServer':
      return RelayServer.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'StorageLevel':
    default:
      RegExpMatch? match;

      if (value is List && (match = _regList.firstMatch(targetType)) != null) {
        targetType = match![1]!; // ignore: parameter_assignments
        return value
                .map<BaseType>(
                  (dynamic v) => deserialize<BaseType, BaseType>(
                    v,
                    targetType,
                    growable: growable,
                  ),
                )
                .toList(growable: growable)
            as ReturnType;
      }
      if (value is Set && (match = _regSet.firstMatch(targetType)) != null) {
        targetType = match![1]!; // ignore: parameter_assignments
        return value
                .map<BaseType>(
                  (dynamic v) => deserialize<BaseType, BaseType>(
                    v,
                    targetType,
                    growable: growable,
                  ),
                )
                .toSet()
            as ReturnType;
      }
      if (value is Map && (match = _regMap.firstMatch(targetType)) != null) {
        targetType = match![1]!.trim(); // ignore: parameter_assignments
        return Map<String, BaseType>.fromIterables(
          value.keys as Iterable<String>,
          value.values.map(
            (dynamic v) => deserialize<BaseType, BaseType>(
              v,
              targetType,
              growable: growable,
            ),
          ),
        ) as ReturnType;
      }
      break;
  }
  throw Exception('Cannot deserialize');
}
