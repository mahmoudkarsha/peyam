import 'package:sdk_api/src/generated/src/model/account_invitation.dart';
import 'package:sdk_api/src/generated/src/model/account_invitation_invited_by.dart';
import 'package:sdk_api/src/generated/src/model/account_invitation_list.dart';
import 'package:sdk_api/src/generated/src/model/audit_log_entry.dart';
import 'package:sdk_api/src/generated/src/model/audit_log_entry_list.dart';
import 'package:sdk_api/src/generated/src/model/ban.dart';
import 'package:sdk_api/src/generated/src/model/call.dart';
import 'package:sdk_api/src/generated/src/model/call_connection.dart';
import 'package:sdk_api/src/generated/src/model/call_list.dart';
import 'package:sdk_api/src/generated/src/model/call_mute.dart';
import 'package:sdk_api/src/generated/src/model/call_problem.dart';
import 'package:sdk_api/src/generated/src/model/change_list.dart';
import 'package:sdk_api/src/generated/src/model/confirmation.dart';
import 'package:sdk_api/src/generated/src/model/confirmed.dart';
import 'package:sdk_api/src/generated/src/model/conversation.dart';
import 'package:sdk_api/src/generated/src/model/conversation_changes.dart';
import 'package:sdk_api/src/generated/src/model/conversation_list.dart';
import 'package:sdk_api/src/generated/src/model/conversation_member.dart';
import 'package:sdk_api/src/generated/src/model/conversation_member_changes.dart';
import 'package:sdk_api/src/generated/src/model/conversation_member_list.dart';
import 'package:sdk_api/src/generated/src/model/conversation_receipt.dart';
import 'package:sdk_api/src/generated/src/model/created_account_invitation.dart';
import 'package:sdk_api/src/generated/src/model/created_account_invitation_invited_by.dart';
import 'package:sdk_api/src/generated/src/model/customer.dart';
import 'package:sdk_api/src/generated/src/model/customer_changes.dart';
import 'package:sdk_api/src/generated/src/model/customer_list.dart';
import 'package:sdk_api/src/generated/src/model/customer_organization.dart';
import 'package:sdk_api/src/generated/src/model/customer_organization_changes.dart';
import 'package:sdk_api/src/generated/src/model/customer_organization_list.dart';
import 'package:sdk_api/src/generated/src/model/customer_organization_ref.dart';
import 'package:sdk_api/src/generated/src/model/customer_organization_summary.dart';
import 'package:sdk_api/src/generated/src/model/customer_owner.dart';
import 'package:sdk_api/src/generated/src/model/customer_ref.dart';
import 'package:sdk_api/src/generated/src/model/customer_subscription.dart';
import 'package:sdk_api/src/generated/src/model/customer_subscription_changes.dart';
import 'package:sdk_api/src/generated/src/model/customer_subscription_list.dart';
import 'package:sdk_api/src/generated/src/model/customer_switches.dart';
import 'package:sdk_api/src/generated/src/model/exported_conversation.dart';
import 'package:sdk_api/src/generated/src/model/extra_limits.dart';
import 'package:sdk_api/src/generated/src/model/failed_job.dart';
import 'package:sdk_api/src/generated/src/model/failed_job_list.dart';
import 'package:sdk_api/src/generated/src/model/file_object.dart';
import 'package:sdk_api/src/generated/src/model/file_upload.dart';
import 'package:sdk_api/src/generated/src/model/file_with_links.dart';
import 'package:sdk_api/src/generated/src/model/inspected_organization_invitation.dart';
import 'package:sdk_api/src/generated/src/model/job_queue.dart';
import 'package:sdk_api/src/generated/src/model/job_queue_list.dart';
import 'package:sdk_api/src/generated/src/model/joined_organization.dart';
import 'package:sdk_api/src/generated/src/model/live_ticket.dart';
import 'package:sdk_api/src/generated/src/model/mail_server.dart';
import 'package:sdk_api/src/generated/src/model/mail_settings.dart';
import 'package:sdk_api/src/generated/src/model/mail_test_problem.dart';
import 'package:sdk_api/src/generated/src/model/me.dart';
import 'package:sdk_api/src/generated/src/model/me_changes.dart';
import 'package:sdk_api/src/generated/src/model/me_organizations_inner.dart';
import 'package:sdk_api/src/generated/src/model/me_user.dart';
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
import 'package:sdk_api/src/generated/src/model/new_account_invitation.dart';
import 'package:sdk_api/src/generated/src/model/new_call.dart';
import 'package:sdk_api/src/generated/src/model/new_conversation.dart';
import 'package:sdk_api/src/generated/src/model/new_conversation_members.dart';
import 'package:sdk_api/src/generated/src/model/new_customer.dart';
import 'package:sdk_api/src/generated/src/model/new_file_upload.dart';
import 'package:sdk_api/src/generated/src/model/new_mail_settings.dart';
import 'package:sdk_api/src/generated/src/model/new_member.dart';
import 'package:sdk_api/src/generated/src/model/new_message.dart';
import 'package:sdk_api/src/generated/src/model/new_organization.dart';
import 'package:sdk_api/src/generated/src/model/new_organization_invitation.dart';
import 'package:sdk_api/src/generated/src/model/new_payment.dart';
import 'package:sdk_api/src/generated/src/model/new_plan.dart';
import 'package:sdk_api/src/generated/src/model/new_push_device.dart';
import 'package:sdk_api/src/generated/src/model/new_push_subscription.dart';
import 'package:sdk_api/src/generated/src/model/new_push_subscription_keys.dart';
import 'package:sdk_api/src/generated/src/model/new_recording_link.dart';
import 'package:sdk_api/src/generated/src/model/offered_plan.dart';
import 'package:sdk_api/src/generated/src/model/offered_plan_list.dart';
import 'package:sdk_api/src/generated/src/model/organization.dart';
import 'package:sdk_api/src/generated/src/model/organization_export_record.dart';
import 'package:sdk_api/src/generated/src/model/organization_export_record_organization.dart';
import 'package:sdk_api/src/generated/src/model/organization_invitation.dart';
import 'package:sdk_api/src/generated/src/model/organization_invitation_list.dart';
import 'package:sdk_api/src/generated/src/model/organization_invitation_sign_up.dart';
import 'package:sdk_api/src/generated/src/model/organization_invitation_token.dart';
import 'package:sdk_api/src/generated/src/model/organization_member.dart';
import 'package:sdk_api/src/generated/src/model/organization_overview.dart';
import 'package:sdk_api/src/generated/src/model/organization_settings.dart';
import 'package:sdk_api/src/generated/src/model/organization_settings_changes.dart';
import 'package:sdk_api/src/generated/src/model/organization_storage.dart';
import 'package:sdk_api/src/generated/src/model/past_call.dart';
import 'package:sdk_api/src/generated/src/model/past_call_conversation.dart';
import 'package:sdk_api/src/generated/src/model/past_call_list.dart';
import 'package:sdk_api/src/generated/src/model/payment.dart';
import 'package:sdk_api/src/generated/src/model/payment_cancellation.dart';
import 'package:sdk_api/src/generated/src/model/payment_list.dart';
import 'package:sdk_api/src/generated/src/model/person.dart';
import 'package:sdk_api/src/generated/src/model/plan.dart';
import 'package:sdk_api/src/generated/src/model/plan_changes.dart';
import 'package:sdk_api/src/generated/src/model/plan_limit.dart';
import 'package:sdk_api/src/generated/src/model/plan_limit_problem.dart';
import 'package:sdk_api/src/generated/src/model/plan_limits.dart';
import 'package:sdk_api/src/generated/src/model/plan_list.dart';
import 'package:sdk_api/src/generated/src/model/plan_ref.dart';
import 'package:sdk_api/src/generated/src/model/platform_audit_log_entry.dart';
import 'package:sdk_api/src/generated/src/model/platform_audit_log_entry_list.dart';
import 'package:sdk_api/src/generated/src/model/platform_limit.dart';
import 'package:sdk_api/src/generated/src/model/platform_limit_changes.dart';
import 'package:sdk_api/src/generated/src/model/platform_limits.dart';
import 'package:sdk_api/src/generated/src/model/platform_overview.dart';
import 'package:sdk_api/src/generated/src/model/platform_settings.dart';
import 'package:sdk_api/src/generated/src/model/platform_settings_changes.dart';
import 'package:sdk_api/src/generated/src/model/platform_user.dart';
import 'package:sdk_api/src/generated/src/model/platform_user_list.dart';
import 'package:sdk_api/src/generated/src/model/presence.dart';
import 'package:sdk_api/src/generated/src/model/presence_list.dart';
import 'package:sdk_api/src/generated/src/model/price.dart';
import 'package:sdk_api/src/generated/src/model/problem.dart';
import 'package:sdk_api/src/generated/src/model/problem_errors_inner.dart';
import 'package:sdk_api/src/generated/src/model/push_device.dart';
import 'package:sdk_api/src/generated/src/model/push_settings.dart';
import 'package:sdk_api/src/generated/src/model/push_subscription.dart';
import 'package:sdk_api/src/generated/src/model/queue_stats.dart';
import 'package:sdk_api/src/generated/src/model/reason.dart';
import 'package:sdk_api/src/generated/src/model/receipt.dart';
import 'package:sdk_api/src/generated/src/model/recording.dart';
import 'package:sdk_api/src/generated/src/model/recording_access.dart';
import 'package:sdk_api/src/generated/src/model/recording_access_list.dart';
import 'package:sdk_api/src/generated/src/model/recording_link.dart';
import 'package:sdk_api/src/generated/src/model/recording_list.dart';
import 'package:sdk_api/src/generated/src/model/recording_notice.dart';
import 'package:sdk_api/src/generated/src/model/recording_notice_confirmation.dart';
import 'package:sdk_api/src/generated/src/model/registration.dart';
import 'package:sdk_api/src/generated/src/model/relay_credentials.dart';
import 'package:sdk_api/src/generated/src/model/relay_server.dart';
import 'package:sdk_api/src/generated/src/model/session.dart';
import 'package:sdk_api/src/generated/src/model/session_list.dart';
import 'package:sdk_api/src/generated/src/model/subscription.dart';
import 'package:sdk_api/src/generated/src/model/subscription_contact.dart';
import 'package:sdk_api/src/generated/src/model/subscription_usage.dart';
import 'package:sdk_api/src/generated/src/model/suspension.dart';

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
    case 'AccountInvitation':
      return AccountInvitation.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'AccountInvitationInvitedBy':
      return AccountInvitationInvitedBy.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'AccountInvitationList':
      return AccountInvitationList.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'AccountInvitationStatus':
    case 'AuditLogEntry':
      return AuditLogEntry.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'AuditLogEntryList':
      return AuditLogEntryList.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'Ban':
      return Ban.fromJson(value as Map<String, dynamic>) as ReturnType;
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
    case 'Confirmation':
      return Confirmation.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'Confirmed':
      return Confirmed.fromJson(value as Map<String, dynamic>) as ReturnType;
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
    case 'CreatedAccountInvitation':
      return CreatedAccountInvitation.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'CreatedAccountInvitationInvitedBy':
      return CreatedAccountInvitationInvitedBy.fromJson(
        value as Map<String, dynamic>,
      ) as ReturnType;
    case 'Customer':
      return Customer.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'CustomerChanges':
      return CustomerChanges.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'CustomerList':
      return CustomerList.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'CustomerOrganization':
      return CustomerOrganization.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'CustomerOrganizationChanges':
      return CustomerOrganizationChanges.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'CustomerOrganizationList':
      return CustomerOrganizationList.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'CustomerOrganizationRef':
      return CustomerOrganizationRef.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'CustomerOrganizationSummary':
      return CustomerOrganizationSummary.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'CustomerOwner':
      return CustomerOwner.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'CustomerRef':
      return CustomerRef.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'CustomerSubscription':
      return CustomerSubscription.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'CustomerSubscriptionChanges':
      return CustomerSubscriptionChanges.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'CustomerSubscriptionList':
      return CustomerSubscriptionList.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'CustomerSwitches':
      return CustomerSwitches.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'ExportRecordKind':
    case 'ExportedConversation':
      return ExportedConversation.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'ExtraLimits':
      return ExtraLimits.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'FailedJob':
      return FailedJob.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'FailedJobList':
      return FailedJobList.fromJson(value as Map<String, dynamic>)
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
    case 'InspectedOrganizationInvitation':
      return InspectedOrganizationInvitation.fromJson(
        value as Map<String, dynamic>,
      ) as ReturnType;
    case 'InvitedRole':
    case 'JobQueue':
      return JobQueue.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'JobQueueList':
      return JobQueueList.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'JoinedOrganization':
      return JoinedOrganization.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'LiveTicket':
      return LiveTicket.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'MailServer':
      return MailServer.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'MailSettings':
      return MailSettings.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'MailSource':
    case 'MailTestProblem':
      return MailTestProblem.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'MailTestReason':
    case 'Me':
      return Me.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'MeChanges':
      return MeChanges.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'MeOrganizationsInner':
      return MeOrganizationsInner.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'MeUser':
      return MeUser.fromJson(value as Map<String, dynamic>) as ReturnType;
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
    case 'NewAccountInvitation':
      return NewAccountInvitation.fromJson(value as Map<String, dynamic>)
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
    case 'NewCustomer':
      return NewCustomer.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'NewFileUpload':
      return NewFileUpload.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'NewMailSettings':
      return NewMailSettings.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'NewMember':
      return NewMember.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'NewMessage':
      return NewMessage.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'NewMessageType':
    case 'NewOrganization':
      return NewOrganization.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'NewOrganizationInvitation':
      return NewOrganizationInvitation.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'NewPayment':
      return NewPayment.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'NewPlan':
      return NewPlan.fromJson(value as Map<String, dynamic>) as ReturnType;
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
    case 'OfferedPlan':
      return OfferedPlan.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'OfferedPlanList':
      return OfferedPlanList.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'Organization':
      return Organization.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'OrganizationExportRecord':
      return OrganizationExportRecord.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'OrganizationExportRecordOrganization':
      return OrganizationExportRecordOrganization.fromJson(
        value as Map<String, dynamic>,
      ) as ReturnType;
    case 'OrganizationInvitation':
      return OrganizationInvitation.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'OrganizationInvitationList':
      return OrganizationInvitationList.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'OrganizationInvitationSignUp':
      return OrganizationInvitationSignUp.fromJson(
        value as Map<String, dynamic>,
      ) as ReturnType;
    case 'OrganizationInvitationStatus':
    case 'OrganizationInvitationToken':
      return OrganizationInvitationToken.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'OrganizationMember':
      return OrganizationMember.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'OrganizationOverview':
      return OrganizationOverview.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'OrganizationRole':
    case 'OrganizationSettings':
      return OrganizationSettings.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'OrganizationSettingsChanges':
      return OrganizationSettingsChanges.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'OrganizationStorage':
      return OrganizationStorage.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'PaidBy':
    case 'PastCall':
      return PastCall.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PastCallConversation':
      return PastCallConversation.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'PastCallList':
      return PastCallList.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'Payment':
      return Payment.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PaymentCancellation':
      return PaymentCancellation.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'PaymentList':
      return PaymentList.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'Person':
      return Person.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PhonePlatform':
    case 'PictureSize':
    case 'Plan':
      return Plan.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PlanChanges':
      return PlanChanges.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PlanLimit':
      return PlanLimit.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PlanLimitName':
    case 'PlanLimitProblem':
      return PlanLimitProblem.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'PlanLimits':
      return PlanLimits.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PlanList':
      return PlanList.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PlanRef':
      return PlanRef.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PlatformAuditLogEntry':
      return PlatformAuditLogEntry.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'PlatformAuditLogEntryList':
      return PlatformAuditLogEntryList.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'PlatformLimit':
      return PlatformLimit.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'PlatformLimitChanges':
      return PlatformLimitChanges.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'PlatformLimits':
      return PlatformLimits.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'PlatformOverview':
      return PlatformOverview.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'PlatformSettings':
      return PlatformSettings.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'PlatformSettingsChanges':
      return PlatformSettingsChanges.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'PlatformUser':
      return PlatformUser.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PlatformUserList':
      return PlatformUserList.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'Presence':
      return Presence.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'PresenceList':
      return PresenceList.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'Price':
      return Price.fromJson(value as Map<String, dynamic>) as ReturnType;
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
    case 'QueueStats':
      return QueueStats.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'Reason':
      return Reason.fromJson(value as Map<String, dynamic>) as ReturnType;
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
    case 'Registration':
      return Registration.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'RelayCredentials':
      return RelayCredentials.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'RelayServer':
      return RelayServer.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'Session':
      return Session.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'SessionList':
      return SessionList.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'StorageLevel':
    case 'Subscription':
      return Subscription.fromJson(value as Map<String, dynamic>) as ReturnType;
    case 'SubscriptionAccess':
    case 'SubscriptionContact':
      return SubscriptionContact.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'SubscriptionFilter':
    case 'SubscriptionUsage':
      return SubscriptionUsage.fromJson(value as Map<String, dynamic>)
          as ReturnType;
    case 'Suspension':
      return Suspension.fromJson(value as Map<String, dynamic>) as ReturnType;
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
