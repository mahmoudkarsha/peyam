// Generated from ../../contracts/errors.yaml by scripts/generate-errors.sh. Do not edit.
enum ErrorCode {
  validationFailed('VALIDATION_FAILED', 400),
  unauthenticated('UNAUTHENTICATED', 401),
  forbidden('FORBIDDEN', 403),
  noOrganization('NO_ORGANIZATION', 403),
  passwordChangeRequired('PASSWORD_CHANGE_REQUIRED', 403),
  loginDisabled('LOGIN_DISABLED', 403),
  notFound('NOT_FOUND', 404),
  concurrentChange('CONCURRENT_CHANGE', 409),
  requestTooLarge('REQUEST_TOO_LARGE', 413),
  rateLimited('RATE_LIMITED', 429),
  overloaded('OVERLOADED', 503),
  internalError('INTERNAL_ERROR', 500),
  accountExists('ACCOUNT_EXISTS', 409),
  organizationSuspended('ORGANIZATION_SUSPENDED', 403),
  planLimitReached('PLAN_LIMIT_REACHED', 403),
  memberNotFound('MEMBER_NOT_FOUND', 404),
  memberExists('MEMBER_EXISTS', 409),
  memberIsSelf('MEMBER_IS_SELF', 422),
  memberHandleTaken('MEMBER_HANDLE_TAKEN', 409),
  organizationLastOwner('ORGANIZATION_LAST_OWNER', 409),
  organizationUploadLimitTooHigh('ORGANIZATION_UPLOAD_LIMIT_TOO_HIGH', 422),
  conversationNotFound('CONVERSATION_NOT_FOUND', 404),
  conversationIsDirect('CONVERSATION_IS_DIRECT', 409),
  conversationWithSelf('CONVERSATION_WITH_SELF', 422),
  conversationMemberNotFound('CONVERSATION_MEMBER_NOT_FOUND', 404),
  conversationLastAdmin('CONVERSATION_LAST_ADMIN', 409),
  conversationReadOnly('CONVERSATION_READ_ONLY', 403),
  messageNotFound('MESSAGE_NOT_FOUND', 404),
  messageNotEditable('MESSAGE_NOT_EDITABLE', 409),
  messageClientIdTaken('MESSAGE_CLIENT_ID_TAKEN', 409),
  messageQuoteNotFound('MESSAGE_QUOTE_NOT_FOUND', 422),
  changesCursorExpired('CHANGES_CURSOR_EXPIRED', 410),
  fileNotFound('FILE_NOT_FOUND', 404),
  fileTooLarge('FILE_TOO_LARGE', 422),
  fileTypeNotSupported('FILE_TYPE_NOT_SUPPORTED', 422),
  filePendingLimitReached('FILE_PENDING_LIMIT_REACHED', 422),
  fileNotReady('FILE_NOT_READY', 409),
  fileNotUsable('FILE_NOT_USABLE', 422),
  fileNotViewable('FILE_NOT_VIEWABLE', 422),
  fileInUse('FILE_IN_USE', 409),
  pushSubscriptionNotFound('PUSH_SUBSCRIPTION_NOT_FOUND', 404),
  pushDeviceNotFound('PUSH_DEVICE_NOT_FOUND', 404),
  liveTicketInvalid('LIVE_TICKET_INVALID', 401),
  liveOriginNotAllowed('LIVE_ORIGIN_NOT_ALLOWED', 403),
  liveConnectionLimitReached('LIVE_CONNECTION_LIMIT_REACHED', 429),
  callNotFound('CALL_NOT_FOUND', 404),
  callNotSupported('CALL_NOT_SUPPORTED', 422),
  callDisabled('CALL_DISABLED', 403),
  callVideoDisabled('CALL_VIDEO_DISABLED', 403),
  callGroupDisabled('CALL_GROUP_DISABLED', 403),
  callScreenSharingDisabled('CALL_SCREEN_SHARING_DISABLED', 403),
  callInProgress('CALL_IN_PROGRESS', 409),
  callAlreadyJoined('CALL_ALREADY_JOINED', 409),
  callBusy('CALL_BUSY', 409),
  callFull('CALL_FULL', 409),
  callRemoved('CALL_REMOVED', 403),
  callIsDirect('CALL_IS_DIRECT', 409),
  callNeedsMediaServer('CALL_NEEDS_MEDIA_SERVER', 409),
  callNotRinging('CALL_NOT_RINGING', 409),
  callNotJoined('CALL_NOT_JOINED', 409),
  callParticipantNotFound('CALL_PARTICIPANT_NOT_FOUND', 404),
  callParticipantIsSelf('CALL_PARTICIPANT_IS_SELF', 422),
  mediaServerUnavailable('MEDIA_SERVER_UNAVAILABLE', 503),
  mediaServerSignatureInvalid('MEDIA_SERVER_SIGNATURE_INVALID', 401),
  mediaServerEventMismatch('MEDIA_SERVER_EVENT_MISMATCH', 403),
  recordingUnavailable('RECORDING_UNAVAILABLE', 503),
  recordingSpaceFull('RECORDING_SPACE_FULL', 503),
  recordingNotFound('RECORDING_NOT_FOUND', 404),
  recordingNotReady('RECORDING_NOT_READY', 409);

  const ErrorCode(this.code, this.status);

  final String code;
  final int status;

  static ErrorCode? fromCode(String code) {
    for (final value in values) {
      if (value.code == code) return value;
    }
    return null;
  }
}
