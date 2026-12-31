// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get formSaving => 'Loading…';

  @override
  String get screenLoading => 'Loading…';

  @override
  String get signInTitle => 'Sign in';

  @override
  String get signInButton => 'Sign in';

  @override
  String get signOut => 'Sign out';

  @override
  String get signOutConfirm => 'Sign out of this device?';

  @override
  String get emailLabel => 'Email';

  @override
  String get passwordLabel => 'Password';

  @override
  String get forgotPassword => 'Forgot your password?';

  @override
  String get inviteOnly =>
      'Accounts are created by invitation from your organization.';

  @override
  String get forgotTitle => 'Reset password';

  @override
  String get forgotIntro =>
      'Enter your email and we will send you a link to choose a new password.';

  @override
  String get forgotSent =>
      'If an account exists for this email, a reset link is on its way.';

  @override
  String get forgotButton => 'Send reset link';

  @override
  String get backToSignIn => 'Back to sign in';

  @override
  String get newPasswordTitle => 'Choose a password';

  @override
  String get newPasswordLabel => 'New password';

  @override
  String get confirmPasswordLabel => 'Confirm password';

  @override
  String get passwordsDontMatch => 'Passwords do not match.';

  @override
  String get savePassword => 'Save password';

  @override
  String get linkInvalid => 'This link is invalid or has expired.';

  @override
  String get sessionEnded => 'Your session has ended. Please sign in again.';

  @override
  String get inviteTitle => 'Invitation';

  @override
  String inviteJoin(String org) {
    return 'Join $org';
  }

  @override
  String get inviteAccept => 'Accept invitation';

  @override
  String get inviteCreate => 'Create account and join';

  @override
  String get yourName => 'Your name';

  @override
  String get inviteSignIn =>
      'You already have an account. Sign in to accept the invitation.';

  @override
  String get haveInviteLink => 'Join with an invitation link';

  @override
  String get pasteInvite => 'Paste the invitation link from your email';

  @override
  String get errorInviteLinkInvalid =>
      'This does not look like an invitation link.';

  @override
  String get continueButton => 'Continue';

  @override
  String get noOrganizationTitle => 'No organization';

  @override
  String get chooseOrganization => 'Choose an organization to continue:';

  @override
  String get noOrganization =>
      'You are not a member of any organization yet. Ask your administrator for an invitation.';

  @override
  String get navChats => 'Chats';

  @override
  String get navContacts => 'Contacts';

  @override
  String get navCalls => 'Call';

  @override
  String get navSettings => 'Settings';

  @override
  String get chatsEmpty =>
      'No conversations yet. Add a contact to start chatting.';

  @override
  String get contactsEmpty => 'No contacts yet.';

  @override
  String get nameLabel => 'Display name';

  @override
  String get bioLabel => 'Bio';

  @override
  String get profileSaved => 'Profile saved';

  @override
  String get languageLabel => 'Language';

  @override
  String get themeLabel => 'Theme';

  @override
  String get themeSystem => 'System';

  @override
  String get themeLight => 'Light';

  @override
  String get themeDark => 'Dark';

  @override
  String get roleOwner => 'Owner';

  @override
  String get roleAdmin => 'Admin';

  @override
  String get roleMember => 'Member';

  @override
  String get saveButton => 'Save';

  @override
  String get screenTryAgain => 'Retry';

  @override
  String get formStay => 'Cancel';

  @override
  String get formLeave => 'Discard';

  @override
  String get errorNoConnection => 'Network error. Check your connection.';

  @override
  String get errorRateLimited => 'Too many requests. Slow down a little.';

  @override
  String get errorInternalError => 'Something went wrong. Please try again.';

  @override
  String get errorForbidden => 'You are not allowed to do that.';

  @override
  String get errorInvalidEmailOrPassword => 'Wrong email or password.';

  @override
  String get errorInviteNotFound => 'This invitation link is not valid.';

  @override
  String get errorInviteInvalid =>
      'This invitation has expired or was already used.';

  @override
  String get errorInviteEmailMismatch =>
      'This invitation is for a different email address.';

  @override
  String get errorAccountExists =>
      'An account with this email exists. Sign in to accept.';

  @override
  String get errorOrganizationSuspended => 'Your organization is suspended.';

  @override
  String get errorFileTooLarge => 'The file is too large.';

  @override
  String get errorFileTypeNotSupported => 'This file type is not allowed.';

  @override
  String get errorMemberHandleTaken => 'This handle is already taken.';

  @override
  String get errorConversationReadOnly => 'Only channel admins can post here.';

  @override
  String get errorCallDisabled => 'Calls are disabled in your organization.';

  @override
  String get errorCallVideoDisabled =>
      'Video calls are disabled in your organization.';

  @override
  String get errorCallBusy => 'The user is busy.';

  @override
  String get errorCallAlreadyJoined => 'You are already in a call.';

  @override
  String get errorCallNotSupported => 'Calls are not available in channels.';

  @override
  String get errorCallInProgress =>
      'A call is already running in this conversation.';

  @override
  String get errorMediaServerUnavailable =>
      'Group calls are not available on this server.';

  @override
  String get errorCallFull => 'This call is full.';

  @override
  String get errorRecordingUnavailable =>
      'Call recording is not available on this server.';

  @override
  String get errorCallScreenSharingDisabled =>
      'Screen sharing is disabled in your organization.';

  @override
  String get errorCallGroupDisabled =>
      'Group calls are disabled in your organization.';

  @override
  String get errorCallNotFound => 'This call has already ended.';

  @override
  String get errorCallRemoved => 'You were removed from this call.';

  @override
  String get errorCallNotJoined => 'Join the call first.';

  @override
  String formOptional(String label) {
    return '$label (optional)';
  }

  @override
  String get formLeaveTitle => 'Leave without saving?';

  @override
  String get formLeaveText => 'What you typed will be lost.';

  @override
  String get screenLoadFailed => 'This couldn\'t be loaded.';

  @override
  String get screenNotFound => 'This doesn\'t exist, or not any more.';

  @override
  String get fieldErrorRequired => 'Fill this in';

  @override
  String get fieldErrorWrongFormat => 'This doesn\'t look right';

  @override
  String get fieldErrorTooShort => 'This is too short';

  @override
  String get fieldErrorTooLong => 'This is too long';

  @override
  String get fieldErrorTooSmall => 'This is too small';

  @override
  String get fieldErrorTooLarge => 'This is too large';

  @override
  String get fieldErrorNotAllowed => 'Choose one of the values';

  @override
  String get fieldErrorUnknownField => 'This can\'t be saved';

  @override
  String get errorValidationFailed =>
      'Some values are wrong. Check them and try again.';

  @override
  String get errorUnauthenticated => 'Sign in again to go on.';

  @override
  String get errorNotFound => 'This doesn\'t exist, or not any more.';

  @override
  String get errorConcurrentChange =>
      'Someone changed this in the meantime. Load it again.';

  @override
  String get errorOverloaded =>
      'We are very busy right now. Please try again in a moment.';

  @override
  String get errorNoOrganization => 'Choose an organization.';

  @override
  String get errorPasswordChangeRequired =>
      'Choose a password of your own first.';

  @override
  String get errorLoginDisabled => 'Signing in is switched off at the moment.';

  @override
  String get errorRequestTooLarge => 'That is too much at once. Send less.';

  @override
  String get errorPlanLimitReached =>
      'The plan of your organization has no room for this.';

  @override
  String get errorMemberNotFound =>
      'There is no such person in this organization.';

  @override
  String get errorMemberExists => 'This person is in the organization already.';

  @override
  String get errorMemberIsSelf =>
      'You can\'t remove yourself. Leave the organization instead.';

  @override
  String get errorOrganizationLastOwner =>
      'An organization needs an owner. Make somebody else an owner first.';

  @override
  String get errorOrganizationUploadLimitTooHigh =>
      'The server takes no files as large as this.';

  @override
  String get errorConversationNotFound => 'This conversation doesn\'t exist.';

  @override
  String get errorConversationIsDirect =>
      'This isn\'t possible in a direct chat.';

  @override
  String get errorConversationWithSelf => 'Choose somebody else.';

  @override
  String get errorConversationMemberNotFound =>
      'This person is not in the conversation.';

  @override
  String get errorConversationLastAdmin =>
      'A group needs an admin. Make somebody else an admin first.';

  @override
  String get errorMessageNotFound => 'This message doesn\'t exist any more.';

  @override
  String get errorMessageNotEditable => 'This message can\'t be edited.';

  @override
  String get errorMessageClientIdTaken =>
      'The message couldn\'t be sent. Send it again.';

  @override
  String get errorMessageQuoteNotFound => 'The message you answer is gone.';

  @override
  String get errorChangesCursorExpired => 'Your chats must be loaded again.';

  @override
  String get errorFileNotFound => 'This file doesn\'t exist.';

  @override
  String get errorFilePendingLimitReached =>
      'Too many files are being checked. Wait a moment.';

  @override
  String get errorFileNotReady => 'The file isn\'t ready yet.';

  @override
  String get errorFileNotUsable => 'This file can\'t be used here.';

  @override
  String get errorFileNotViewable => 'This file can\'t be shown. Download it.';

  @override
  String get errorFileInUse => 'The file is in use.';

  @override
  String get errorPushSubscriptionNotFound =>
      'The notification subscription is already gone.';

  @override
  String get errorPushDeviceNotFound => 'This device is already gone.';

  @override
  String get errorLiveTicketInvalid =>
      'The connection could not be opened. Try again.';

  @override
  String get errorLiveOriginNotAllowed => 'This website may not connect.';

  @override
  String get errorLiveConnectionLimitReached =>
      'The app is open in too many places. Close it somewhere else.';

  @override
  String get errorCallIsDirect => 'This isn\'t possible in this call.';

  @override
  String get errorCallNeedsMediaServer => 'Start the call again.';

  @override
  String get errorCallNotRinging => 'The call no longer rings.';

  @override
  String get errorCallParticipantNotFound => 'This person is not in the call.';

  @override
  String get errorCallParticipantIsSelf =>
      'You can\'t remove yourself. Hang up instead.';

  @override
  String get errorMediaServerSignatureInvalid =>
      'Calls aren\'t set up correctly. Ask support.';

  @override
  String get errorMediaServerEventMismatch =>
      'Calls aren\'t set up correctly. Ask support.';

  @override
  String get errorRecordingSpaceFull =>
      'This call must be recorded, and there is no room for it. Ask support.';

  @override
  String get errorRecordingNotFound => 'This recording doesn\'t exist.';

  @override
  String get errorRecordingNotReady => 'The recording isn\'t ready yet.';

  @override
  String get errorEmailNotVerified =>
      'Confirm your email address first. Look for our email.';

  @override
  String get errorBanned => 'Your account has been suspended.';

  @override
  String get errorInvalidCode => 'This code is wrong.';

  @override
  String get errorTooManyCodes => 'Too many attempts. Sign in again.';

  @override
  String get errorAccountLocked =>
      'Too many wrong codes. Your account is locked for a while.';

  @override
  String get errorSecondStepExpired => 'This took too long. Sign in again.';

  @override
  String get errorInvalidPassword => 'The current password is wrong.';

  @override
  String get errorSamePassword => 'Choose a new password, not the old one.';

  @override
  String get errorPasswordTooShort => 'Use at least 12 characters.';

  @override
  String get errorRegistrationDisabled => 'Nobody can sign up at the moment.';

  @override
  String get errorSessionNotFound => 'This login has already ended.';

  @override
  String get passwordHint => 'At least 12 characters.';

  @override
  String get passwordSet => 'Your password is set. You can sign in now.';

  @override
  String welcomeTo(String platform) {
    return 'Sign in to $platform';
  }

  @override
  String get secondStepTitle => 'Second step';

  @override
  String get secondStepIntro =>
      'Enter the 6 digits from your authenticator app.';

  @override
  String get codeLabel => 'Code';

  @override
  String get recoveryIntro =>
      'Enter one of your recovery codes. Each works once.';

  @override
  String get recoveryLabel => 'Recovery code';

  @override
  String get useRecoveryCode => 'Use a recovery code instead';

  @override
  String get useAppCode => 'Use the app\'s code instead';

  @override
  String get verifyButton => 'Confirm';

  @override
  String get temporaryTitle => 'Choose your own password';

  @override
  String get temporaryIntro =>
      'You signed in with a temporary password. Choose one of your own to go on.';

  @override
  String get currentPasswordLabel => 'Temporary password';

  @override
  String get signUpTitle => 'Create an account';

  @override
  String get signUpButton => 'Create account';

  @override
  String get signUpLink => 'New here? Create an account';

  @override
  String get signUpCheckEmail =>
      'Look into your email and confirm your address. Then sign in.';

  @override
  String get signUpClosed =>
      'Nobody can sign up at the moment. Ask your organization for an invitation.';

  @override
  String inviteFor(String email, String role) {
    return 'Invitation for $email as $role.';
  }

  @override
  String inviteWrongAccount(String email) {
    return 'You are signed in as $email. Sign out and use the invited email.';
  }

  @override
  String get noOrganizationRetry => 'Check again';

  @override
  String get unreachable =>
      'The server can\'t be reached. Check your connection.';

  @override
  String get callsEmpty => 'No calls yet.';

  @override
  String get accountTitle => 'My account';

  @override
  String get handleLabel => 'Handle';

  @override
  String get handleHint => 'Your organization changes it.';

  @override
  String get loginsTitle => 'Where you are signed in';

  @override
  String get thisDevice => 'This device';

  @override
  String get unknownDevice => 'Unknown device';

  @override
  String lastUsed(String when) {
    return 'Last used $when';
  }

  @override
  String get signOutDevice => 'Sign out this login';

  @override
  String get signOutOthers => 'Sign out everywhere else';

  @override
  String get switchOrganization => 'Switch organization';

  @override
  String get backButton => 'Back';

  @override
  String get closeButton => 'Close';

  @override
  String get cancelButton => 'Cancel';

  @override
  String get okButton => 'OK';

  @override
  String get copyButton => 'Copy';

  @override
  String get cutButton => 'Cut';

  @override
  String get pasteButton => 'Paste';

  @override
  String get selectAllButton => 'Select all';

  @override
  String get menuButton => 'Menu';

  @override
  String get timeJustNow => 'just now';

  @override
  String timeMinutesAgo(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count minutes ago',
      one: '1 minute ago',
    );
    return '$_temp0';
  }

  @override
  String timeHoursAgo(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count hours ago',
      one: '1 hour ago',
    );
    return '$_temp0';
  }

  @override
  String timeDaysAgo(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count days ago',
      one: 'yesterday',
    );
    return '$_temp0';
  }
}
