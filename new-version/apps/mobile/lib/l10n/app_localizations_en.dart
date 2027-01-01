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

  @override
  String get addButton => 'Add';

  @override
  String get addByHandle => 'Add by handle, e.g. @sara';

  @override
  String get addContact => 'Add contact';

  @override
  String get addMembers => 'Add members';

  @override
  String get admin => 'Admin';

  @override
  String get attachFile => 'Attach files';

  @override
  String get callMissed => 'Missed call';

  @override
  String get callRecorded => 'Recorded';

  @override
  String get callTitle => 'Call';

  @override
  String get callVideo => 'Video call';

  @override
  String get callVoice => 'Voice call';

  @override
  String get changePicture => 'Change picture';

  @override
  String get channel => 'Channel';

  @override
  String get channelHint => 'In a channel only admins can post; members read.';

  @override
  String get channelReadOnly => 'Only channel admins can post here.';

  @override
  String get connecting => 'Connecting…';

  @override
  String get contactAdded => 'Added to contacts';

  @override
  String get contactsHint =>
      'Contacts are saved with your account, the same on the phone and in the browser.';

  @override
  String get conversationInfo => 'Conversation info';

  @override
  String get conversationStart => 'This is the beginning of the conversation';

  @override
  String get copied => 'Copied';

  @override
  String get copyText => 'Copy text';

  @override
  String get createButton => 'Create';

  @override
  String get deleteButton => 'Delete';

  @override
  String get deleteChannel => 'Delete channel';

  @override
  String get deleteConversationConfirm =>
      'Delete this conversation? All messages are deleted for every member. This cannot be undone.';

  @override
  String get deleteGroup => 'Delete group';

  @override
  String get deleteMessageConfirm => 'Delete this message for everyone?';

  @override
  String get discardMessage => 'Discard';

  @override
  String get discardRecording => 'Delete recording';

  @override
  String get editMessage => 'Edit';

  @override
  String get editingMessage => 'Editing message';

  @override
  String fileActions(String name) {
    return 'Actions for $name';
  }

  @override
  String get fileRefused => 'The file was refused and not sent.';

  @override
  String get fileSaved => 'File saved';

  @override
  String fileTooLargeFor(String limit) {
    return 'This file is too large. The limit is $limit.';
  }

  @override
  String get fromCamera => 'Camera';

  @override
  String get fromFiles => 'File';

  @override
  String get fromGallery => 'Photos and videos';

  @override
  String get group => 'Group';

  @override
  String get groupHint => 'Everyone in a group can write.';

  @override
  String get groupName => 'Name';

  @override
  String get handleNotFound => 'Nobody with this handle.';

  @override
  String lastSeen(String time) {
    return 'last seen $time';
  }

  @override
  String get leaveButton => 'Leave';

  @override
  String get leaveChannel => 'Leave channel';

  @override
  String get leaveConfirm => 'Leave this conversation?';

  @override
  String get leaveGroup => 'Leave group';

  @override
  String get likeButton => 'Send a like';

  @override
  String get linkNotOpened => 'The link couldn\'t be opened.';

  @override
  String get loadOlder => 'Load older messages';

  @override
  String get makeAdmin => 'Make admin';

  @override
  String memberActions(String name) {
    return 'Actions for $name';
  }

  @override
  String memberCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count members',
      one: '1 member',
    );
    return '$_temp0';
  }

  @override
  String get messageDeleted => 'This message was deleted';

  @override
  String get messageEdited => 'edited';

  @override
  String get messageFile => 'File';

  @override
  String get messagePhoto => 'Photo';

  @override
  String get messageUnknown => 'This message needs a newer version of the app.';

  @override
  String get messageVideo => 'Video';

  @override
  String get messageVoice => 'Voice message';

  @override
  String get microphoneRefused =>
      'Without the microphone no voice message can be recorded. You can allow it in the phone\'s settings.';

  @override
  String get newChannel => 'New channel';

  @override
  String get newChat => 'New chat';

  @override
  String get newConversation => 'New conversation';

  @override
  String get newGroup => 'New group';

  @override
  String get noMessages => 'No messages yet';

  @override
  String get offline => 'offline';

  @override
  String get online => 'online';

  @override
  String get pauseButton => 'Pause';

  @override
  String get pauseRecording => 'Pause recording';

  @override
  String get permissionRefused =>
      'The app isn\'t allowed to do this. You can allow it in the phone\'s settings.';

  @override
  String get playButton => 'Play';

  @override
  String playbackSpeed(String speed) {
    return 'Playback speed $speed×';
  }

  @override
  String get poke => 'Poke';

  @override
  String get pokeSent => 'Poke sent';

  @override
  String pokedBy(String name) {
    return '$name poked you';
  }

  @override
  String get quoteUnavailable => 'Message not available';

  @override
  String get recordVoice => 'Record a voice message';

  @override
  String get recording => 'Recording';

  @override
  String get recordingConfirm => 'I understand';

  @override
  String get recordingOffBody =>
      'Calls are no longer recorded. Earlier recordings are kept according to the organization\'s policy.';

  @override
  String get recordingOffTitle => 'Calls are no longer recorded';

  @override
  String get recordingOnBody =>
      'Calls in this organization are now recorded. Only the organization\'s owners can access recordings.';

  @override
  String get recordingOnTitle => 'Calls are now recorded';

  @override
  String get removeAdmin => 'Remove admin';

  @override
  String get removeButton => 'Remove';

  @override
  String removeContact(String name) {
    return 'Remove $name from contacts';
  }

  @override
  String removeMemberConfirm(String name) {
    return 'Remove $name?';
  }

  @override
  String get removePicture => 'Remove picture';

  @override
  String get renameButton => 'Rename';

  @override
  String get reply => 'Reply';

  @override
  String replyingTo(String name) {
    return 'Replying to $name';
  }

  @override
  String get resumeRecording => 'Resume recording';

  @override
  String get reviewRecording => 'Stop and review';

  @override
  String get saveFile => 'Save';

  @override
  String get searchHint => 'Search';

  @override
  String get searchNothing => 'No results';

  @override
  String get sendButton => 'Send';

  @override
  String get shareFile => 'Share';

  @override
  String get slideToCancel => 'Slide to cancel';

  @override
  String get statusChecking => 'Being checked for viruses';

  @override
  String get statusDelivered => 'Delivered';

  @override
  String get statusRead => 'Read';

  @override
  String get statusSending => 'Sending';

  @override
  String get statusSent => 'Sent';

  @override
  String get statusWaiting => 'Waiting for a connection';

  @override
  String get typing => 'typing…';

  @override
  String typingOne(String name) {
    return '$name is typing…';
  }

  @override
  String unreadCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count unread messages',
      one: '1 unread message',
      zero: 'No unread messages',
    );
    return '$_temp0';
  }

  @override
  String get videoFailed => 'The video can\'t be played.';

  @override
  String get voiceHoldHint => 'Hold to record, release to send';

  @override
  String get voicePosition => 'Position in the voice message';

  @override
  String get writeMessage => 'Write a message…';

  @override
  String get errorPasswordNeeded => 'Sign in with your password.';

  @override
  String get errorSecondFactorNeeded =>
      'This needs the second step of signing in.';

  @override
  String get errorConfirmationFailed => 'The password or the code is wrong.';

  @override
  String get errorMailServerMissing => 'No emails can be sent at the moment.';

  @override
  String get errorFileStorageUnavailable =>
      'Files can\'t be stored or read at the moment.';

  @override
  String get errorIdempotencyKeyReused =>
      'This was already sent with other content.';

  @override
  String get errorOrganizationLimitReached =>
      'No further organization is possible.';

  @override
  String get errorOrganizationSlugTaken =>
      'Another organization has this short name.';

  @override
  String get errorCustomerNotFound => 'Customer not found.';

  @override
  String get errorCustomerOwnerActive => 'The owner has signed in already.';

  @override
  String get errorCustomerLimitBelowOrganizations =>
      'The customer has more organizations than that.';

  @override
  String get errorPlatformUserNotFound => 'User not found.';

  @override
  String get errorPlatformUserSelfBan => 'You can\'t block yourself.';

  @override
  String get errorMailHostNotAllowed => 'This mail server can\'t be used.';

  @override
  String get errorMailPasswordRequired => 'The mail server needs its password.';

  @override
  String get errorMailTestFailed => 'The test email wasn\'t sent.';

  @override
  String get errorJobNotFound => 'Job not found.';

  @override
  String get errorJobNotFailed => 'The job has not failed.';

  @override
  String get errorAccountInOtherCustomer =>
      'This person belongs to another customer.';

  @override
  String get errorInvitationNotPending =>
      'This invitation can\'t be used any more.';

  @override
  String get errorInvitationOtherAddress =>
      'This invitation is for another email address.';

  @override
  String get jumpToNewest => 'Jump to the newest message';

  @override
  String get emojiButton => 'Emoji';

  @override
  String get errorContactsFull => 'Your contact list is full.';

  @override
  String get callIncomingVoice => 'Incoming voice call';

  @override
  String get callIncomingVideo => 'Incoming video call';

  @override
  String get callGroupVoice => 'Group voice call';

  @override
  String get callGroupVideo => 'Group video call';

  @override
  String get callRinging => 'Ringing…';

  @override
  String get callReconnecting => 'Reconnecting…';

  @override
  String get callAccept => 'Accept';

  @override
  String get callDecline => 'Decline';

  @override
  String get callHangUp => 'Hang up';

  @override
  String get callLeave => 'Leave call';

  @override
  String get callMute => 'Mute';

  @override
  String get callUnmute => 'Unmute';

  @override
  String get callCamera => 'Camera';

  @override
  String get callSwitchCamera => 'Switch camera';

  @override
  String get callSpeaker => 'Speaker';

  @override
  String get callShareScreen => 'Share screen';

  @override
  String get callStopShare => 'Stop sharing';

  @override
  String get callYouShare =>
      'You are sharing your screen. Everyone in the call can see it.';

  @override
  String callSharesScreen(String name) {
    return '$name is sharing their screen';
  }

  @override
  String get callMinimise => 'Minimize';

  @override
  String get callReturn => 'Return to the call';

  @override
  String get callPeople => 'Participants';

  @override
  String get callYou => 'You';

  @override
  String get callMicOn => 'Microphone on';

  @override
  String get callMicOff => 'Microphone off';

  @override
  String callCameraPicture(String name) {
    return 'Video of $name';
  }

  @override
  String callScreenPicture(String name) {
    return 'Screen of $name';
  }

  @override
  String callPersonActions(String name) {
    return 'Options for $name';
  }

  @override
  String callMutePerson(String name) {
    return 'Mute $name';
  }

  @override
  String callStopCamera(String name) {
    return 'Turn off the camera of $name';
  }

  @override
  String callStopScreen(String name) {
    return 'Stop the screen share of $name';
  }

  @override
  String callRemovePerson(String name) {
    return 'Remove $name from the call';
  }

  @override
  String callRemoveConfirm(String name) {
    return 'Remove $name from the call?';
  }

  @override
  String get callEndForAll => 'End call for everyone';

  @override
  String get callEndForAllConfirm => 'End the call for everyone?';

  @override
  String get callRecordingActive => 'Recording';

  @override
  String get callRecordedNotice =>
      'This call is recorded. Only the owners of the organization can access recordings.';

  @override
  String get callRecordedTitle => 'This call is recorded';

  @override
  String get callContinue => 'Join call';

  @override
  String get callRunning => 'Call in progress';

  @override
  String callPeopleCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count participants',
      one: '1 participant',
    );
    return '$_temp0';
  }

  @override
  String get callJoin => 'Join';

  @override
  String get callOverEnded => 'Call ended';

  @override
  String get callOverRejected => 'Call declined';

  @override
  String get callOverNoAnswer => 'No answer';

  @override
  String get callOverElsewhere => 'Answered on another device';

  @override
  String get callOverFailed => 'Call dropped';

  @override
  String get callOverModerator => 'The call was ended for everyone';

  @override
  String get callOverRemoved => 'You were removed from the call';

  @override
  String get callNoAnswerVoice => 'Voice call, no answer';

  @override
  String get callNoAnswerVideo => 'Video call, no answer';

  @override
  String callStartAgain(String name) {
    return 'Call $name again';
  }

  @override
  String get callOngoingNotification => 'Call in progress';

  @override
  String get callChannel => 'Calls';

  @override
  String get messagesChannel => 'Messages';

  @override
  String get pushTitle => 'Notifications';

  @override
  String get pushAskTitle => 'Turn on notifications?';

  @override
  String get pushAskBody =>
      'Then you learn of new messages and calls while the app is closed. They are delivered through the notification service of Google or Apple.';

  @override
  String get pushAllow => 'Turn on';

  @override
  String get pushLater => 'Not now';

  @override
  String get pushSwitchHint => 'New messages and calls while the app is closed';

  @override
  String get pushUnavailable => 'Notifications aren\'t set up for this app.';

  @override
  String get pushDenied =>
      'The phone blocks notifications of this app. Allow them in the phone\'s settings.';

  @override
  String get pushFailed =>
      'Notifications could not be turned on. Try again later.';

  @override
  String get errorSecondStepRequired => 'A second step is needed here.';

  @override
  String get errorCustomerNameWrong => 'The name doesn’t match the customer.';

  @override
  String get errorCustomerDeleted => 'This customer is deleted.';

  @override
  String get errorCustomerNotDeleted => 'This customer isn’t deleted.';

  @override
  String get errorCustomerErased => 'This customer is erased for good.';

  @override
  String get errorSubscriptionEnded =>
      'The subscription of your organization has ended.';

  @override
  String get errorFeatureNotInPlan => 'Your plan doesn’t include this.';

  @override
  String get errorPlanNotFound => 'This plan doesn’t exist.';

  @override
  String get errorPlanNameTaken => 'A plan with this name exists already.';

  @override
  String get errorPlanInUse => 'This plan is in use.';

  @override
  String get errorPlanIsDefault => 'This is the default plan.';

  @override
  String get errorPlanRetired => 'This plan isn’t offered any more.';

  @override
  String get errorCustomerAbovePlan =>
      'The customer uses more than this plan allows.';

  @override
  String get errorPaymentNotFound => 'This payment doesn’t exist.';

  @override
  String get errorPaymentNotNewest => 'Only the newest payment can be removed.';

  @override
  String get secondStepSetupTitle => 'Set up a second step';

  @override
  String get secondStepSetupText =>
      'Your organization asks everybody for a second step at the sign-in. Confirm your password, then set it up to go on.';

  @override
  String get secondStepAgainText =>
      'This sign-in was made without your second step. Sign in again with it.';

  @override
  String get secondStepSignInAgain => 'Sign in again';

  @override
  String secondStepWorkIn(String name) {
    return 'Work in $name';
  }

  @override
  String get secondStepCardTitle => 'Sign-in with a second step';

  @override
  String get secondStepEnableText =>
      'Confirm your password. Then connect your authenticator app.';

  @override
  String get secondStepIsOn => 'The second step is on.';

  @override
  String get secondStepIsOff => 'The second step is off.';

  @override
  String get secondStepTurnOn => 'Turn on';

  @override
  String get secondStepTurnOff => 'Turn off';

  @override
  String get secondStepTurnOffText =>
      'Then your password alone is enough to sign in.';

  @override
  String get secondStepNewCodes => 'New recovery codes';

  @override
  String get secondStepNewCodesText => 'Your old recovery codes stop working.';

  @override
  String get secondStepKeyText =>
      'Add this key to your authenticator app. Then enter the 6 digits that it shows.';

  @override
  String get secondStepCopyKey => 'Copy the key';

  @override
  String get secondStepOpenApp => 'Open the authenticator app';

  @override
  String get secondStepNoApp =>
      'No authenticator app was found. Install one, then add the key.';

  @override
  String get secondStepCodesTitle => 'Keep your recovery codes';

  @override
  String get secondStepCodesText =>
      'With one of them you can sign in without your authenticator app. They are shown only now.';

  @override
  String get secondStepCodesSaved => 'I saved them';

  @override
  String get unknownPerson => 'Unknown user';

  @override
  String get callsAll => 'All';

  @override
  String get callsMissed => 'Missed';

  @override
  String get callsNoneMissed => 'No missed calls';

  @override
  String get readOnlyNotice =>
      'The plan has ended. Everything can be read, and nothing can be changed or sent.';

  @override
  String get readOnlyHint =>
      'Not possible: the plan has ended and everything is read-only.';

  @override
  String planReminder(String date, String until) {
    return 'The paid time ended on $date. From $until everything is read-only.';
  }

  @override
  String get chatExport => 'Export chat';

  @override
  String get fileNoApp => 'No app on this phone can open this file.';

  @override
  String get fileNotOpened => 'The file couldn\'t be opened.';

  @override
  String get messageNotSent => 'Not sent';

  @override
  String uploadPercent(int percent) {
    return '$percent%';
  }

  @override
  String removeContactConfirm(String name) {
    return 'Remove $name from contacts?';
  }

  @override
  String peopleSelected(int count) {
    return '$count selected';
  }

  @override
  String get signedOutPlain => 'You were signed out.';

  @override
  String get signedOutElsewhere => 'You signed in on another device.';

  @override
  String get signedOutByAdmin => 'An administrator signed you out.';

  @override
  String get signedOutBlocked => 'Your account was blocked.';

  @override
  String get signedOutMembership =>
      'You are no longer a member of this organization.';
}
