import 'package:mobile/l10n/app_localizations.dart';
import 'package:mobile/shared/errors/api_error.dart';
import 'package:mobile/shared/errors/generated/error_code.dart';

/// What the user reads when a call failed (DES-ERR-08). Never the API's
/// `detail`.
String errorText(AppLocalizations l10n, ApiError error) => error.hasNoAnswer
    ? l10n.errorNoConnection
    : codeText(l10n, error.rawCode, error.code);

/// The text of whatever a call threw.
String failureText(AppLocalizations l10n, Object failure) =>
    failure is ApiError ? errorText(l10n, failure) : l10n.errorInternalError;

/// The text of a code. The first cases are codes of the login, which this app's
/// catalog doesn't have (yet). There is no `_ =>` for the catalog, so a new code
/// doesn't compile until it has a text here.
String codeText(
  AppLocalizations l10n,
  String? rawCode, [
  ErrorCode? code,
]) => switch (rawCode) {
  'INVALID_EMAIL_OR_PASSWORD' => l10n.errorInvalidEmailOrPassword,
  'INVALID_PASSWORD' => l10n.errorInvalidPassword,
  'EMAIL_NOT_VERIFIED' => l10n.errorEmailNotVerified,
  'BANNED_USER' => l10n.errorBanned,
  'INVALID_CODE' || 'INVALID_BACKUP_CODE' => l10n.errorInvalidCode,
  'TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE' => l10n.errorTooManyCodes,
  'ACCOUNT_TEMPORARILY_LOCKED' => l10n.errorAccountLocked,
  'INVALID_TWO_FACTOR_COOKIE' => l10n.errorSecondStepExpired,
  'INVALID_TOKEN' => l10n.linkInvalid,
  'PASSWORD_TOO_SHORT' => l10n.errorPasswordTooShort,
  'PASSWORD_TOO_LONG' => l10n.fieldErrorTooLong,
  'SAME_PASSWORD' => l10n.errorSamePassword,
  'REGISTRATION_DISABLED' => l10n.errorRegistrationDisabled,
  'SESSION_NOT_FOUND' => l10n.errorSessionNotFound,
  'ORGANIZATION_NOT_FOUND' => l10n.errorNotFound,
  'INVITE_NOT_FOUND' => l10n.errorInviteNotFound,
  'INVITE_INVALID' => l10n.errorInviteInvalid,
  'INVITE_EMAIL_MISMATCH' => l10n.errorInviteEmailMismatch,
  _ => switch (code ?? ErrorCode.fromCode(rawCode ?? '')) {
    ErrorCode.passwordNeeded => l10n.errorPasswordNeeded,
    ErrorCode.samePassword => l10n.errorSamePassword,
    ErrorCode.secondFactorNeeded => l10n.errorSecondFactorNeeded,
    ErrorCode.confirmationFailed => l10n.errorConfirmationFailed,
    ErrorCode.mailServerMissing => l10n.errorMailServerMissing,
    ErrorCode.fileStorageUnavailable => l10n.errorFileStorageUnavailable,
    ErrorCode.accountInvitationNotFound => l10n.errorInviteNotFound,
    ErrorCode.accountInvitationNotPending => l10n.errorInviteInvalid,
    ErrorCode.registrationDisabled => l10n.errorRegistrationDisabled,
    ErrorCode.idempotencyKeyReused => l10n.errorIdempotencyKeyReused,
    ErrorCode.sessionNotFound => l10n.errorSessionNotFound,
    ErrorCode.organizationNotFound => l10n.errorNotFound,
    ErrorCode.organizationLimitReached => l10n.errorOrganizationLimitReached,
    ErrorCode.organizationSlugTaken => l10n.errorOrganizationSlugTaken,
    ErrorCode.customerNotFound => l10n.errorCustomerNotFound,
    ErrorCode.customerOwnerActive => l10n.errorCustomerOwnerActive,
    ErrorCode.customerLimitBelowOrganizations =>
      l10n.errorCustomerLimitBelowOrganizations,
    ErrorCode.platformUserNotFound => l10n.errorPlatformUserNotFound,
    ErrorCode.platformUserSelfBan => l10n.errorPlatformUserSelfBan,
    ErrorCode.mailHostNotAllowed => l10n.errorMailHostNotAllowed,
    ErrorCode.mailPasswordRequired => l10n.errorMailPasswordRequired,
    ErrorCode.mailTestFailed => l10n.errorMailTestFailed,
    ErrorCode.jobNotFound => l10n.errorJobNotFound,
    ErrorCode.jobNotFailed => l10n.errorJobNotFailed,
    ErrorCode.accountInOtherCustomer => l10n.errorAccountInOtherCustomer,
    ErrorCode.organizationInvitationNotFound => l10n.errorInviteNotFound,
    ErrorCode.organizationInvitationNotPending =>
      l10n.errorInvitationNotPending,
    ErrorCode.organizationInvitationForOtherAddress =>
      l10n.errorInvitationOtherAddress,
    ErrorCode.validationFailed => l10n.errorValidationFailed,
    ErrorCode.unauthenticated => l10n.errorUnauthenticated,
    ErrorCode.forbidden => l10n.errorForbidden,
    ErrorCode.noOrganization => l10n.errorNoOrganization,
    ErrorCode.passwordChangeRequired => l10n.errorPasswordChangeRequired,
    ErrorCode.loginDisabled => l10n.errorLoginDisabled,
    ErrorCode.notFound => l10n.errorNotFound,
    ErrorCode.concurrentChange => l10n.errorConcurrentChange,
    ErrorCode.requestTooLarge => l10n.errorRequestTooLarge,
    ErrorCode.rateLimited => l10n.errorRateLimited,
    ErrorCode.overloaded => l10n.errorOverloaded,
    ErrorCode.internalError => l10n.errorInternalError,
    ErrorCode.accountExists => l10n.errorAccountExists,
    ErrorCode.organizationSuspended => l10n.errorOrganizationSuspended,
    ErrorCode.planLimitReached => l10n.errorPlanLimitReached,
    ErrorCode.memberNotFound => l10n.errorMemberNotFound,
    ErrorCode.memberExists => l10n.errorMemberExists,
    ErrorCode.memberIsSelf => l10n.errorMemberIsSelf,
    ErrorCode.memberHandleTaken => l10n.errorMemberHandleTaken,
    ErrorCode.organizationLastOwner => l10n.errorOrganizationLastOwner,
    ErrorCode.organizationUploadLimitTooHigh =>
      l10n.errorOrganizationUploadLimitTooHigh,
    ErrorCode.conversationNotFound => l10n.errorConversationNotFound,
    ErrorCode.conversationIsDirect => l10n.errorConversationIsDirect,
    ErrorCode.conversationWithSelf => l10n.errorConversationWithSelf,
    ErrorCode.conversationMemberNotFound =>
      l10n.errorConversationMemberNotFound,
    ErrorCode.conversationLastAdmin => l10n.errorConversationLastAdmin,
    ErrorCode.conversationReadOnly => l10n.errorConversationReadOnly,
    ErrorCode.messageNotFound => l10n.errorMessageNotFound,
    ErrorCode.messageNotEditable => l10n.errorMessageNotEditable,
    ErrorCode.messageClientIdTaken => l10n.errorMessageClientIdTaken,
    ErrorCode.messageQuoteNotFound => l10n.errorMessageQuoteNotFound,
    ErrorCode.changesCursorExpired => l10n.errorChangesCursorExpired,
    ErrorCode.fileNotFound => l10n.errorFileNotFound,
    ErrorCode.fileTooLarge => l10n.errorFileTooLarge,
    ErrorCode.fileTypeNotSupported => l10n.errorFileTypeNotSupported,
    ErrorCode.filePendingLimitReached => l10n.errorFilePendingLimitReached,
    ErrorCode.fileNotReady => l10n.errorFileNotReady,
    ErrorCode.fileNotUsable => l10n.errorFileNotUsable,
    ErrorCode.fileNotViewable => l10n.errorFileNotViewable,
    ErrorCode.fileInUse => l10n.errorFileInUse,
    ErrorCode.pushSubscriptionNotFound => l10n.errorPushSubscriptionNotFound,
    ErrorCode.pushDeviceNotFound => l10n.errorPushDeviceNotFound,
    ErrorCode.liveTicketInvalid => l10n.errorLiveTicketInvalid,
    ErrorCode.liveOriginNotAllowed => l10n.errorLiveOriginNotAllowed,
    ErrorCode.liveConnectionLimitReached =>
      l10n.errorLiveConnectionLimitReached,
    ErrorCode.contactsFull => l10n.errorContactsFull,
    ErrorCode.callNotFound => l10n.errorCallNotFound,
    ErrorCode.callNotSupported => l10n.errorCallNotSupported,
    ErrorCode.callDisabled => l10n.errorCallDisabled,
    ErrorCode.callVideoDisabled => l10n.errorCallVideoDisabled,
    ErrorCode.callGroupDisabled => l10n.errorCallGroupDisabled,
    ErrorCode.callScreenSharingDisabled => l10n.errorCallScreenSharingDisabled,
    ErrorCode.callInProgress => l10n.errorCallInProgress,
    ErrorCode.callAlreadyJoined => l10n.errorCallAlreadyJoined,
    ErrorCode.callBusy => l10n.errorCallBusy,
    ErrorCode.callFull => l10n.errorCallFull,
    ErrorCode.callRemoved => l10n.errorCallRemoved,
    ErrorCode.callIsDirect => l10n.errorCallIsDirect,
    ErrorCode.callNeedsMediaServer => l10n.errorCallNeedsMediaServer,
    ErrorCode.callNotRinging => l10n.errorCallNotRinging,
    ErrorCode.callNotJoined => l10n.errorCallNotJoined,
    ErrorCode.callParticipantNotFound => l10n.errorCallParticipantNotFound,
    ErrorCode.callParticipantIsSelf => l10n.errorCallParticipantIsSelf,
    ErrorCode.mediaServerUnavailable => l10n.errorMediaServerUnavailable,
    ErrorCode.mediaServerSignatureInvalid =>
      l10n.errorMediaServerSignatureInvalid,
    ErrorCode.mediaServerEventMismatch => l10n.errorMediaServerEventMismatch,
    ErrorCode.recordingUnavailable => l10n.errorRecordingUnavailable,
    ErrorCode.recordingSpaceFull => l10n.errorRecordingSpaceFull,
    ErrorCode.recordingNotFound => l10n.errorRecordingNotFound,
    ErrorCode.recordingNotReady => l10n.errorRecordingNotReady,
    null => l10n.errorInternalError,
  },
};

/// What the user reads under a field: the eight codes that are the same in
/// every project (API-ERR-03).
String fieldErrorText(AppLocalizations l10n, String code) => switch (code) {
  'REQUIRED' => l10n.fieldErrorRequired,
  'TOO_SHORT' => l10n.fieldErrorTooShort,
  'TOO_LONG' => l10n.fieldErrorTooLong,
  'TOO_SMALL' => l10n.fieldErrorTooSmall,
  'TOO_LARGE' => l10n.fieldErrorTooLarge,
  'NOT_ALLOWED' => l10n.fieldErrorNotAllowed,
  'UNKNOWN_FIELD' => l10n.fieldErrorUnknownField,
  _ => l10n.fieldErrorWrongFormat,
};
