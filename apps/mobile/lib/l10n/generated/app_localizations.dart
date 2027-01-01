import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_en.dart';
import 'app_localizations_ku.dart';
import 'app_localizations_tr.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'generated/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('en'),
    Locale('ku'),
    Locale('tr'),
  ];

  /// No description provided for @formSaving.
  ///
  /// In en, this message translates to:
  /// **'Loading…'**
  String get formSaving;

  /// No description provided for @screenLoading.
  ///
  /// In en, this message translates to:
  /// **'Loading…'**
  String get screenLoading;

  /// No description provided for @signInTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get signInTitle;

  /// No description provided for @signInButton.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get signInButton;

  /// No description provided for @signOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get signOut;

  /// No description provided for @signOutConfirm.
  ///
  /// In en, this message translates to:
  /// **'Sign out of this device?'**
  String get signOutConfirm;

  /// No description provided for @emailLabel.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get emailLabel;

  /// No description provided for @passwordLabel.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get passwordLabel;

  /// No description provided for @forgotPassword.
  ///
  /// In en, this message translates to:
  /// **'Forgot your password?'**
  String get forgotPassword;

  /// No description provided for @inviteOnly.
  ///
  /// In en, this message translates to:
  /// **'Accounts are created by invitation from your organization.'**
  String get inviteOnly;

  /// No description provided for @forgotTitle.
  ///
  /// In en, this message translates to:
  /// **'Reset password'**
  String get forgotTitle;

  /// No description provided for @forgotIntro.
  ///
  /// In en, this message translates to:
  /// **'Enter your email and we will send you a link to choose a new password.'**
  String get forgotIntro;

  /// No description provided for @forgotSent.
  ///
  /// In en, this message translates to:
  /// **'If an account exists for this email, a reset link is on its way.'**
  String get forgotSent;

  /// No description provided for @forgotButton.
  ///
  /// In en, this message translates to:
  /// **'Send reset link'**
  String get forgotButton;

  /// No description provided for @backToSignIn.
  ///
  /// In en, this message translates to:
  /// **'Back to sign in'**
  String get backToSignIn;

  /// No description provided for @newPasswordTitle.
  ///
  /// In en, this message translates to:
  /// **'Choose a password'**
  String get newPasswordTitle;

  /// No description provided for @newPasswordLabel.
  ///
  /// In en, this message translates to:
  /// **'New password'**
  String get newPasswordLabel;

  /// No description provided for @confirmPasswordLabel.
  ///
  /// In en, this message translates to:
  /// **'Confirm password'**
  String get confirmPasswordLabel;

  /// No description provided for @passwordsDontMatch.
  ///
  /// In en, this message translates to:
  /// **'Passwords do not match.'**
  String get passwordsDontMatch;

  /// No description provided for @savePassword.
  ///
  /// In en, this message translates to:
  /// **'Save password'**
  String get savePassword;

  /// No description provided for @linkInvalid.
  ///
  /// In en, this message translates to:
  /// **'This link is invalid or has expired.'**
  String get linkInvalid;

  /// No description provided for @sessionEnded.
  ///
  /// In en, this message translates to:
  /// **'Your session has ended. Please sign in again.'**
  String get sessionEnded;

  /// No description provided for @inviteTitle.
  ///
  /// In en, this message translates to:
  /// **'Invitation'**
  String get inviteTitle;

  /// No description provided for @inviteJoin.
  ///
  /// In en, this message translates to:
  /// **'Join {org}'**
  String inviteJoin(String org);

  /// No description provided for @inviteAccept.
  ///
  /// In en, this message translates to:
  /// **'Accept invitation'**
  String get inviteAccept;

  /// No description provided for @inviteCreate.
  ///
  /// In en, this message translates to:
  /// **'Create account and join'**
  String get inviteCreate;

  /// No description provided for @yourName.
  ///
  /// In en, this message translates to:
  /// **'Your name'**
  String get yourName;

  /// No description provided for @inviteSignIn.
  ///
  /// In en, this message translates to:
  /// **'You already have an account. Sign in to accept the invitation.'**
  String get inviteSignIn;

  /// No description provided for @haveInviteLink.
  ///
  /// In en, this message translates to:
  /// **'Join with an invitation link'**
  String get haveInviteLink;

  /// No description provided for @pasteInvite.
  ///
  /// In en, this message translates to:
  /// **'Paste the invitation link from your email'**
  String get pasteInvite;

  /// No description provided for @errorInviteLinkInvalid.
  ///
  /// In en, this message translates to:
  /// **'This does not look like an invitation link.'**
  String get errorInviteLinkInvalid;

  /// No description provided for @continueButton.
  ///
  /// In en, this message translates to:
  /// **'Continue'**
  String get continueButton;

  /// No description provided for @noOrganizationTitle.
  ///
  /// In en, this message translates to:
  /// **'No organization'**
  String get noOrganizationTitle;

  /// No description provided for @chooseOrganization.
  ///
  /// In en, this message translates to:
  /// **'Choose an organization to continue:'**
  String get chooseOrganization;

  /// No description provided for @noOrganization.
  ///
  /// In en, this message translates to:
  /// **'You are not a member of any organization yet. Ask your administrator for an invitation.'**
  String get noOrganization;

  /// No description provided for @navChats.
  ///
  /// In en, this message translates to:
  /// **'Chats'**
  String get navChats;

  /// No description provided for @navContacts.
  ///
  /// In en, this message translates to:
  /// **'Contacts'**
  String get navContacts;

  /// No description provided for @navCalls.
  ///
  /// In en, this message translates to:
  /// **'Call'**
  String get navCalls;

  /// No description provided for @navSettings.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get navSettings;

  /// No description provided for @chatsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No conversations yet. Add a contact to start chatting.'**
  String get chatsEmpty;

  /// No description provided for @contactsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No contacts yet.'**
  String get contactsEmpty;

  /// No description provided for @nameLabel.
  ///
  /// In en, this message translates to:
  /// **'Display name'**
  String get nameLabel;

  /// No description provided for @bioLabel.
  ///
  /// In en, this message translates to:
  /// **'Bio'**
  String get bioLabel;

  /// No description provided for @profileSaved.
  ///
  /// In en, this message translates to:
  /// **'Profile saved'**
  String get profileSaved;

  /// No description provided for @languageLabel.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get languageLabel;

  /// No description provided for @themeLabel.
  ///
  /// In en, this message translates to:
  /// **'Theme'**
  String get themeLabel;

  /// No description provided for @themeSystem.
  ///
  /// In en, this message translates to:
  /// **'System'**
  String get themeSystem;

  /// No description provided for @themeLight.
  ///
  /// In en, this message translates to:
  /// **'Light'**
  String get themeLight;

  /// No description provided for @themeDark.
  ///
  /// In en, this message translates to:
  /// **'Dark'**
  String get themeDark;

  /// No description provided for @roleOwner.
  ///
  /// In en, this message translates to:
  /// **'Owner'**
  String get roleOwner;

  /// No description provided for @roleAdmin.
  ///
  /// In en, this message translates to:
  /// **'Admin'**
  String get roleAdmin;

  /// No description provided for @roleMember.
  ///
  /// In en, this message translates to:
  /// **'Member'**
  String get roleMember;

  /// No description provided for @saveButton.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get saveButton;

  /// No description provided for @screenTryAgain.
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get screenTryAgain;

  /// No description provided for @formStay.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get formStay;

  /// No description provided for @formLeave.
  ///
  /// In en, this message translates to:
  /// **'Discard'**
  String get formLeave;

  /// No description provided for @errorNoConnection.
  ///
  /// In en, this message translates to:
  /// **'Network error. Check your connection.'**
  String get errorNoConnection;

  /// No description provided for @errorRateLimited.
  ///
  /// In en, this message translates to:
  /// **'Too many requests. Slow down a little.'**
  String get errorRateLimited;

  /// No description provided for @errorInternalError.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong. Please try again.'**
  String get errorInternalError;

  /// No description provided for @errorForbidden.
  ///
  /// In en, this message translates to:
  /// **'You are not allowed to do that.'**
  String get errorForbidden;

  /// No description provided for @errorInvalidEmailOrPassword.
  ///
  /// In en, this message translates to:
  /// **'Wrong email or password.'**
  String get errorInvalidEmailOrPassword;

  /// No description provided for @errorInviteNotFound.
  ///
  /// In en, this message translates to:
  /// **'This invitation link is not valid.'**
  String get errorInviteNotFound;

  /// No description provided for @errorInviteInvalid.
  ///
  /// In en, this message translates to:
  /// **'This invitation has expired or was already used.'**
  String get errorInviteInvalid;

  /// No description provided for @errorInviteEmailMismatch.
  ///
  /// In en, this message translates to:
  /// **'This invitation is for a different email address.'**
  String get errorInviteEmailMismatch;

  /// No description provided for @errorAccountExists.
  ///
  /// In en, this message translates to:
  /// **'An account with this email exists. Sign in to accept.'**
  String get errorAccountExists;

  /// No description provided for @errorOrganizationSuspended.
  ///
  /// In en, this message translates to:
  /// **'Your organization is suspended.'**
  String get errorOrganizationSuspended;

  /// No description provided for @errorFileTooLarge.
  ///
  /// In en, this message translates to:
  /// **'The file is too large.'**
  String get errorFileTooLarge;

  /// No description provided for @errorFileTypeNotSupported.
  ///
  /// In en, this message translates to:
  /// **'This file type is not allowed.'**
  String get errorFileTypeNotSupported;

  /// No description provided for @errorMemberHandleTaken.
  ///
  /// In en, this message translates to:
  /// **'This handle is already taken.'**
  String get errorMemberHandleTaken;

  /// No description provided for @errorConversationReadOnly.
  ///
  /// In en, this message translates to:
  /// **'Only channel admins can post here.'**
  String get errorConversationReadOnly;

  /// No description provided for @errorCallDisabled.
  ///
  /// In en, this message translates to:
  /// **'Calls are disabled in your organization.'**
  String get errorCallDisabled;

  /// No description provided for @errorCallVideoDisabled.
  ///
  /// In en, this message translates to:
  /// **'Video calls are disabled in your organization.'**
  String get errorCallVideoDisabled;

  /// No description provided for @errorCallBusy.
  ///
  /// In en, this message translates to:
  /// **'The user is busy.'**
  String get errorCallBusy;

  /// No description provided for @errorCallAlreadyJoined.
  ///
  /// In en, this message translates to:
  /// **'You are already in a call.'**
  String get errorCallAlreadyJoined;

  /// No description provided for @errorCallNotSupported.
  ///
  /// In en, this message translates to:
  /// **'Calls are not available in channels.'**
  String get errorCallNotSupported;

  /// No description provided for @errorCallInProgress.
  ///
  /// In en, this message translates to:
  /// **'A call is already running in this conversation.'**
  String get errorCallInProgress;

  /// No description provided for @errorMediaServerUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Group calls are not available on this server.'**
  String get errorMediaServerUnavailable;

  /// No description provided for @errorCallFull.
  ///
  /// In en, this message translates to:
  /// **'This call is full.'**
  String get errorCallFull;

  /// No description provided for @errorRecordingUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Call recording is not available on this server.'**
  String get errorRecordingUnavailable;

  /// No description provided for @errorCallScreenSharingDisabled.
  ///
  /// In en, this message translates to:
  /// **'Screen sharing is disabled in your organization.'**
  String get errorCallScreenSharingDisabled;

  /// No description provided for @errorCallGroupDisabled.
  ///
  /// In en, this message translates to:
  /// **'Group calls are disabled in your organization.'**
  String get errorCallGroupDisabled;

  /// No description provided for @errorCallNotFound.
  ///
  /// In en, this message translates to:
  /// **'This call has already ended.'**
  String get errorCallNotFound;

  /// No description provided for @errorCallRemoved.
  ///
  /// In en, this message translates to:
  /// **'You were removed from this call.'**
  String get errorCallRemoved;

  /// No description provided for @errorCallNotJoined.
  ///
  /// In en, this message translates to:
  /// **'Join the call first.'**
  String get errorCallNotJoined;

  /// No description provided for @formOptional.
  ///
  /// In en, this message translates to:
  /// **'{label} (optional)'**
  String formOptional(String label);

  /// No description provided for @formLeaveTitle.
  ///
  /// In en, this message translates to:
  /// **'Leave without saving?'**
  String get formLeaveTitle;

  /// No description provided for @formLeaveText.
  ///
  /// In en, this message translates to:
  /// **'What you typed will be lost.'**
  String get formLeaveText;

  /// No description provided for @screenLoadFailed.
  ///
  /// In en, this message translates to:
  /// **'This couldn\'t be loaded.'**
  String get screenLoadFailed;

  /// No description provided for @screenNotFound.
  ///
  /// In en, this message translates to:
  /// **'This doesn\'t exist, or not any more.'**
  String get screenNotFound;

  /// No description provided for @fieldErrorRequired.
  ///
  /// In en, this message translates to:
  /// **'Fill this in'**
  String get fieldErrorRequired;

  /// No description provided for @fieldErrorWrongFormat.
  ///
  /// In en, this message translates to:
  /// **'This doesn\'t look right'**
  String get fieldErrorWrongFormat;

  /// No description provided for @fieldErrorTooShort.
  ///
  /// In en, this message translates to:
  /// **'This is too short'**
  String get fieldErrorTooShort;

  /// No description provided for @fieldErrorTooLong.
  ///
  /// In en, this message translates to:
  /// **'This is too long'**
  String get fieldErrorTooLong;

  /// No description provided for @fieldErrorTooSmall.
  ///
  /// In en, this message translates to:
  /// **'This is too small'**
  String get fieldErrorTooSmall;

  /// No description provided for @fieldErrorTooLarge.
  ///
  /// In en, this message translates to:
  /// **'This is too large'**
  String get fieldErrorTooLarge;

  /// No description provided for @fieldErrorNotAllowed.
  ///
  /// In en, this message translates to:
  /// **'Choose one of the values'**
  String get fieldErrorNotAllowed;

  /// No description provided for @fieldErrorUnknownField.
  ///
  /// In en, this message translates to:
  /// **'This can\'t be saved'**
  String get fieldErrorUnknownField;

  /// No description provided for @errorValidationFailed.
  ///
  /// In en, this message translates to:
  /// **'Some values are wrong. Check them and try again.'**
  String get errorValidationFailed;

  /// No description provided for @errorUnauthenticated.
  ///
  /// In en, this message translates to:
  /// **'Sign in again to go on.'**
  String get errorUnauthenticated;

  /// No description provided for @errorNotFound.
  ///
  /// In en, this message translates to:
  /// **'This doesn\'t exist, or not any more.'**
  String get errorNotFound;

  /// No description provided for @errorConcurrentChange.
  ///
  /// In en, this message translates to:
  /// **'Someone changed this in the meantime. Load it again.'**
  String get errorConcurrentChange;

  /// No description provided for @errorOverloaded.
  ///
  /// In en, this message translates to:
  /// **'We are very busy right now. Please try again in a moment.'**
  String get errorOverloaded;

  /// No description provided for @errorNoOrganization.
  ///
  /// In en, this message translates to:
  /// **'Choose an organization.'**
  String get errorNoOrganization;

  /// No description provided for @errorPasswordChangeRequired.
  ///
  /// In en, this message translates to:
  /// **'Choose a password of your own first.'**
  String get errorPasswordChangeRequired;

  /// No description provided for @errorLoginDisabled.
  ///
  /// In en, this message translates to:
  /// **'Signing in is switched off at the moment.'**
  String get errorLoginDisabled;

  /// No description provided for @errorRequestTooLarge.
  ///
  /// In en, this message translates to:
  /// **'That is too much at once. Send less.'**
  String get errorRequestTooLarge;

  /// No description provided for @errorPlanLimitReached.
  ///
  /// In en, this message translates to:
  /// **'The plan of your organization has no room for this.'**
  String get errorPlanLimitReached;

  /// No description provided for @errorMemberNotFound.
  ///
  /// In en, this message translates to:
  /// **'There is no such person in this organization.'**
  String get errorMemberNotFound;

  /// No description provided for @errorMemberExists.
  ///
  /// In en, this message translates to:
  /// **'This person is in the organization already.'**
  String get errorMemberExists;

  /// No description provided for @errorMemberIsSelf.
  ///
  /// In en, this message translates to:
  /// **'You can\'t remove yourself. Leave the organization instead.'**
  String get errorMemberIsSelf;

  /// No description provided for @errorOrganizationLastOwner.
  ///
  /// In en, this message translates to:
  /// **'An organization needs an owner. Make somebody else an owner first.'**
  String get errorOrganizationLastOwner;

  /// No description provided for @errorOrganizationUploadLimitTooHigh.
  ///
  /// In en, this message translates to:
  /// **'The server takes no files as large as this.'**
  String get errorOrganizationUploadLimitTooHigh;

  /// No description provided for @errorConversationNotFound.
  ///
  /// In en, this message translates to:
  /// **'This conversation doesn\'t exist.'**
  String get errorConversationNotFound;

  /// No description provided for @errorConversationIsDirect.
  ///
  /// In en, this message translates to:
  /// **'This isn\'t possible in a direct chat.'**
  String get errorConversationIsDirect;

  /// No description provided for @errorConversationWithSelf.
  ///
  /// In en, this message translates to:
  /// **'Choose somebody else.'**
  String get errorConversationWithSelf;

  /// No description provided for @errorConversationMemberNotFound.
  ///
  /// In en, this message translates to:
  /// **'This person is not in the conversation.'**
  String get errorConversationMemberNotFound;

  /// No description provided for @errorConversationLastAdmin.
  ///
  /// In en, this message translates to:
  /// **'A group needs an admin. Make somebody else an admin first.'**
  String get errorConversationLastAdmin;

  /// No description provided for @errorMessageNotFound.
  ///
  /// In en, this message translates to:
  /// **'This message doesn\'t exist any more.'**
  String get errorMessageNotFound;

  /// No description provided for @errorMessageNotEditable.
  ///
  /// In en, this message translates to:
  /// **'This message can\'t be edited.'**
  String get errorMessageNotEditable;

  /// No description provided for @errorMessageClientIdTaken.
  ///
  /// In en, this message translates to:
  /// **'The message couldn\'t be sent. Send it again.'**
  String get errorMessageClientIdTaken;

  /// No description provided for @errorMessageQuoteNotFound.
  ///
  /// In en, this message translates to:
  /// **'The message you answer is gone.'**
  String get errorMessageQuoteNotFound;

  /// No description provided for @errorChangesCursorExpired.
  ///
  /// In en, this message translates to:
  /// **'Your chats must be loaded again.'**
  String get errorChangesCursorExpired;

  /// No description provided for @errorFileNotFound.
  ///
  /// In en, this message translates to:
  /// **'This file doesn\'t exist.'**
  String get errorFileNotFound;

  /// No description provided for @errorFilePendingLimitReached.
  ///
  /// In en, this message translates to:
  /// **'Too many files are being checked. Wait a moment.'**
  String get errorFilePendingLimitReached;

  /// No description provided for @errorFileNotReady.
  ///
  /// In en, this message translates to:
  /// **'The file isn\'t ready yet.'**
  String get errorFileNotReady;

  /// No description provided for @errorFileNotUsable.
  ///
  /// In en, this message translates to:
  /// **'This file can\'t be used here.'**
  String get errorFileNotUsable;

  /// No description provided for @errorFileNotViewable.
  ///
  /// In en, this message translates to:
  /// **'This file can\'t be shown. Download it.'**
  String get errorFileNotViewable;

  /// No description provided for @errorFileInUse.
  ///
  /// In en, this message translates to:
  /// **'The file is in use.'**
  String get errorFileInUse;

  /// No description provided for @errorPushSubscriptionNotFound.
  ///
  /// In en, this message translates to:
  /// **'The notification subscription is already gone.'**
  String get errorPushSubscriptionNotFound;

  /// No description provided for @errorPushDeviceNotFound.
  ///
  /// In en, this message translates to:
  /// **'This device is already gone.'**
  String get errorPushDeviceNotFound;

  /// No description provided for @errorLiveTicketInvalid.
  ///
  /// In en, this message translates to:
  /// **'The connection could not be opened. Try again.'**
  String get errorLiveTicketInvalid;

  /// No description provided for @errorLiveOriginNotAllowed.
  ///
  /// In en, this message translates to:
  /// **'This website may not connect.'**
  String get errorLiveOriginNotAllowed;

  /// No description provided for @errorLiveConnectionLimitReached.
  ///
  /// In en, this message translates to:
  /// **'The app is open in too many places. Close it somewhere else.'**
  String get errorLiveConnectionLimitReached;

  /// No description provided for @errorCallIsDirect.
  ///
  /// In en, this message translates to:
  /// **'This isn\'t possible in this call.'**
  String get errorCallIsDirect;

  /// No description provided for @errorCallNeedsMediaServer.
  ///
  /// In en, this message translates to:
  /// **'Start the call again.'**
  String get errorCallNeedsMediaServer;

  /// No description provided for @errorCallNotRinging.
  ///
  /// In en, this message translates to:
  /// **'The call no longer rings.'**
  String get errorCallNotRinging;

  /// No description provided for @errorCallParticipantNotFound.
  ///
  /// In en, this message translates to:
  /// **'This person is not in the call.'**
  String get errorCallParticipantNotFound;

  /// No description provided for @errorCallParticipantIsSelf.
  ///
  /// In en, this message translates to:
  /// **'You can\'t remove yourself. Hang up instead.'**
  String get errorCallParticipantIsSelf;

  /// No description provided for @errorMediaServerSignatureInvalid.
  ///
  /// In en, this message translates to:
  /// **'Calls aren\'t set up correctly. Ask support.'**
  String get errorMediaServerSignatureInvalid;

  /// No description provided for @errorMediaServerEventMismatch.
  ///
  /// In en, this message translates to:
  /// **'Calls aren\'t set up correctly. Ask support.'**
  String get errorMediaServerEventMismatch;

  /// No description provided for @errorRecordingSpaceFull.
  ///
  /// In en, this message translates to:
  /// **'This call must be recorded, and there is no room for it. Ask support.'**
  String get errorRecordingSpaceFull;

  /// No description provided for @errorRecordingNotFound.
  ///
  /// In en, this message translates to:
  /// **'This recording doesn\'t exist.'**
  String get errorRecordingNotFound;

  /// No description provided for @errorRecordingNotReady.
  ///
  /// In en, this message translates to:
  /// **'The recording isn\'t ready yet.'**
  String get errorRecordingNotReady;

  /// No description provided for @errorEmailNotVerified.
  ///
  /// In en, this message translates to:
  /// **'Confirm your email address first. Look for our email.'**
  String get errorEmailNotVerified;

  /// No description provided for @errorBanned.
  ///
  /// In en, this message translates to:
  /// **'Your account has been suspended.'**
  String get errorBanned;

  /// No description provided for @errorInvalidCode.
  ///
  /// In en, this message translates to:
  /// **'This code is wrong.'**
  String get errorInvalidCode;

  /// No description provided for @errorTooManyCodes.
  ///
  /// In en, this message translates to:
  /// **'Too many attempts. Sign in again.'**
  String get errorTooManyCodes;

  /// No description provided for @errorAccountLocked.
  ///
  /// In en, this message translates to:
  /// **'Too many wrong codes. Your account is locked for a while.'**
  String get errorAccountLocked;

  /// No description provided for @errorSecondStepExpired.
  ///
  /// In en, this message translates to:
  /// **'This took too long. Sign in again.'**
  String get errorSecondStepExpired;

  /// No description provided for @errorInvalidPassword.
  ///
  /// In en, this message translates to:
  /// **'The current password is wrong.'**
  String get errorInvalidPassword;

  /// No description provided for @errorSamePassword.
  ///
  /// In en, this message translates to:
  /// **'Choose a new password, not the old one.'**
  String get errorSamePassword;

  /// No description provided for @errorPasswordTooShort.
  ///
  /// In en, this message translates to:
  /// **'Use at least 12 characters.'**
  String get errorPasswordTooShort;

  /// No description provided for @errorRegistrationDisabled.
  ///
  /// In en, this message translates to:
  /// **'Nobody can sign up at the moment.'**
  String get errorRegistrationDisabled;

  /// No description provided for @errorSessionNotFound.
  ///
  /// In en, this message translates to:
  /// **'This login has already ended.'**
  String get errorSessionNotFound;

  /// No description provided for @passwordHint.
  ///
  /// In en, this message translates to:
  /// **'At least 12 characters.'**
  String get passwordHint;

  /// No description provided for @passwordSet.
  ///
  /// In en, this message translates to:
  /// **'Your password is set. You can sign in now.'**
  String get passwordSet;

  /// No description provided for @welcomeTo.
  ///
  /// In en, this message translates to:
  /// **'Sign in to {platform}'**
  String welcomeTo(String platform);

  /// No description provided for @secondStepTitle.
  ///
  /// In en, this message translates to:
  /// **'Second step'**
  String get secondStepTitle;

  /// No description provided for @secondStepIntro.
  ///
  /// In en, this message translates to:
  /// **'Enter the 6 digits from your authenticator app.'**
  String get secondStepIntro;

  /// No description provided for @codeLabel.
  ///
  /// In en, this message translates to:
  /// **'Code'**
  String get codeLabel;

  /// No description provided for @recoveryIntro.
  ///
  /// In en, this message translates to:
  /// **'Enter one of your recovery codes. Each works once.'**
  String get recoveryIntro;

  /// No description provided for @recoveryLabel.
  ///
  /// In en, this message translates to:
  /// **'Recovery code'**
  String get recoveryLabel;

  /// No description provided for @useRecoveryCode.
  ///
  /// In en, this message translates to:
  /// **'Use a recovery code instead'**
  String get useRecoveryCode;

  /// No description provided for @useAppCode.
  ///
  /// In en, this message translates to:
  /// **'Use the app\'s code instead'**
  String get useAppCode;

  /// No description provided for @verifyButton.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get verifyButton;

  /// No description provided for @temporaryTitle.
  ///
  /// In en, this message translates to:
  /// **'Choose your own password'**
  String get temporaryTitle;

  /// No description provided for @temporaryIntro.
  ///
  /// In en, this message translates to:
  /// **'You signed in with a temporary password. Choose one of your own to go on.'**
  String get temporaryIntro;

  /// No description provided for @currentPasswordLabel.
  ///
  /// In en, this message translates to:
  /// **'Temporary password'**
  String get currentPasswordLabel;

  /// No description provided for @signUpTitle.
  ///
  /// In en, this message translates to:
  /// **'Create an account'**
  String get signUpTitle;

  /// No description provided for @signUpButton.
  ///
  /// In en, this message translates to:
  /// **'Create account'**
  String get signUpButton;

  /// No description provided for @signUpLink.
  ///
  /// In en, this message translates to:
  /// **'New here? Create an account'**
  String get signUpLink;

  /// No description provided for @signUpCheckEmail.
  ///
  /// In en, this message translates to:
  /// **'Look into your email and confirm your address. Then sign in.'**
  String get signUpCheckEmail;

  /// No description provided for @signUpClosed.
  ///
  /// In en, this message translates to:
  /// **'Nobody can sign up at the moment. Ask your organization for an invitation.'**
  String get signUpClosed;

  /// No description provided for @inviteFor.
  ///
  /// In en, this message translates to:
  /// **'Invitation for {email} as {role}.'**
  String inviteFor(String email, String role);

  /// No description provided for @inviteWrongAccount.
  ///
  /// In en, this message translates to:
  /// **'You are signed in as {email}. Sign out and use the invited email.'**
  String inviteWrongAccount(String email);

  /// No description provided for @noOrganizationRetry.
  ///
  /// In en, this message translates to:
  /// **'Check again'**
  String get noOrganizationRetry;

  /// No description provided for @unreachable.
  ///
  /// In en, this message translates to:
  /// **'The server can\'t be reached. Check your connection.'**
  String get unreachable;

  /// No description provided for @callsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No calls yet.'**
  String get callsEmpty;

  /// No description provided for @accountTitle.
  ///
  /// In en, this message translates to:
  /// **'My account'**
  String get accountTitle;

  /// No description provided for @handleLabel.
  ///
  /// In en, this message translates to:
  /// **'Handle'**
  String get handleLabel;

  /// No description provided for @handleHint.
  ///
  /// In en, this message translates to:
  /// **'Your organization changes it.'**
  String get handleHint;

  /// No description provided for @loginsTitle.
  ///
  /// In en, this message translates to:
  /// **'Where you are signed in'**
  String get loginsTitle;

  /// No description provided for @thisDevice.
  ///
  /// In en, this message translates to:
  /// **'This device'**
  String get thisDevice;

  /// No description provided for @unknownDevice.
  ///
  /// In en, this message translates to:
  /// **'Unknown device'**
  String get unknownDevice;

  /// No description provided for @lastUsed.
  ///
  /// In en, this message translates to:
  /// **'Last used {when}'**
  String lastUsed(String when);

  /// No description provided for @signOutDevice.
  ///
  /// In en, this message translates to:
  /// **'Sign out this login'**
  String get signOutDevice;

  /// No description provided for @signOutOthers.
  ///
  /// In en, this message translates to:
  /// **'Sign out everywhere else'**
  String get signOutOthers;

  /// No description provided for @switchOrganization.
  ///
  /// In en, this message translates to:
  /// **'Switch organization'**
  String get switchOrganization;

  /// No description provided for @backButton.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get backButton;

  /// No description provided for @closeButton.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get closeButton;

  /// No description provided for @cancelButton.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancelButton;

  /// No description provided for @okButton.
  ///
  /// In en, this message translates to:
  /// **'OK'**
  String get okButton;

  /// No description provided for @copyButton.
  ///
  /// In en, this message translates to:
  /// **'Copy'**
  String get copyButton;

  /// No description provided for @cutButton.
  ///
  /// In en, this message translates to:
  /// **'Cut'**
  String get cutButton;

  /// No description provided for @pasteButton.
  ///
  /// In en, this message translates to:
  /// **'Paste'**
  String get pasteButton;

  /// No description provided for @selectAllButton.
  ///
  /// In en, this message translates to:
  /// **'Select all'**
  String get selectAllButton;

  /// No description provided for @menuButton.
  ///
  /// In en, this message translates to:
  /// **'Menu'**
  String get menuButton;

  /// No description provided for @timeJustNow.
  ///
  /// In en, this message translates to:
  /// **'just now'**
  String get timeJustNow;

  /// No description provided for @timeMinutesAgo.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 minute ago} other{{count} minutes ago}}'**
  String timeMinutesAgo(int count);

  /// No description provided for @timeHoursAgo.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 hour ago} other{{count} hours ago}}'**
  String timeHoursAgo(int count);

  /// No description provided for @timeDaysAgo.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{yesterday} other{{count} days ago}}'**
  String timeDaysAgo(int count);

  /// No description provided for @addButton.
  ///
  /// In en, this message translates to:
  /// **'Add'**
  String get addButton;

  /// No description provided for @addByHandle.
  ///
  /// In en, this message translates to:
  /// **'Add by handle, e.g. @sara'**
  String get addByHandle;

  /// No description provided for @addContact.
  ///
  /// In en, this message translates to:
  /// **'Add contact'**
  String get addContact;

  /// No description provided for @addMembers.
  ///
  /// In en, this message translates to:
  /// **'Add members'**
  String get addMembers;

  /// No description provided for @admin.
  ///
  /// In en, this message translates to:
  /// **'Admin'**
  String get admin;

  /// No description provided for @attachFile.
  ///
  /// In en, this message translates to:
  /// **'Attach files'**
  String get attachFile;

  /// No description provided for @callMissed.
  ///
  /// In en, this message translates to:
  /// **'Missed call'**
  String get callMissed;

  /// No description provided for @callRecorded.
  ///
  /// In en, this message translates to:
  /// **'Recorded'**
  String get callRecorded;

  /// No description provided for @callTitle.
  ///
  /// In en, this message translates to:
  /// **'Call'**
  String get callTitle;

  /// No description provided for @callVideo.
  ///
  /// In en, this message translates to:
  /// **'Video call'**
  String get callVideo;

  /// No description provided for @callVoice.
  ///
  /// In en, this message translates to:
  /// **'Voice call'**
  String get callVoice;

  /// No description provided for @changePicture.
  ///
  /// In en, this message translates to:
  /// **'Change picture'**
  String get changePicture;

  /// No description provided for @channel.
  ///
  /// In en, this message translates to:
  /// **'Channel'**
  String get channel;

  /// No description provided for @channelHint.
  ///
  /// In en, this message translates to:
  /// **'In a channel only admins can post; members read.'**
  String get channelHint;

  /// No description provided for @channelReadOnly.
  ///
  /// In en, this message translates to:
  /// **'Only channel admins can post here.'**
  String get channelReadOnly;

  /// No description provided for @connecting.
  ///
  /// In en, this message translates to:
  /// **'Connecting…'**
  String get connecting;

  /// No description provided for @contactAdded.
  ///
  /// In en, this message translates to:
  /// **'Added to contacts'**
  String get contactAdded;

  /// No description provided for @contactsHint.
  ///
  /// In en, this message translates to:
  /// **'Contacts are saved with your account, the same on the phone and in the browser.'**
  String get contactsHint;

  /// No description provided for @conversationInfo.
  ///
  /// In en, this message translates to:
  /// **'Conversation info'**
  String get conversationInfo;

  /// No description provided for @conversationStart.
  ///
  /// In en, this message translates to:
  /// **'This is the beginning of the conversation'**
  String get conversationStart;

  /// No description provided for @copied.
  ///
  /// In en, this message translates to:
  /// **'Copied'**
  String get copied;

  /// No description provided for @copyText.
  ///
  /// In en, this message translates to:
  /// **'Copy text'**
  String get copyText;

  /// No description provided for @createButton.
  ///
  /// In en, this message translates to:
  /// **'Create'**
  String get createButton;

  /// No description provided for @deleteButton.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get deleteButton;

  /// No description provided for @deleteChannel.
  ///
  /// In en, this message translates to:
  /// **'Delete channel'**
  String get deleteChannel;

  /// No description provided for @deleteConversationConfirm.
  ///
  /// In en, this message translates to:
  /// **'Delete this conversation? All messages are deleted for every member. This cannot be undone.'**
  String get deleteConversationConfirm;

  /// No description provided for @deleteGroup.
  ///
  /// In en, this message translates to:
  /// **'Delete group'**
  String get deleteGroup;

  /// No description provided for @deleteMessageConfirm.
  ///
  /// In en, this message translates to:
  /// **'Delete this message for everyone?'**
  String get deleteMessageConfirm;

  /// No description provided for @discardMessage.
  ///
  /// In en, this message translates to:
  /// **'Discard'**
  String get discardMessage;

  /// No description provided for @discardRecording.
  ///
  /// In en, this message translates to:
  /// **'Delete recording'**
  String get discardRecording;

  /// No description provided for @editMessage.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get editMessage;

  /// No description provided for @editingMessage.
  ///
  /// In en, this message translates to:
  /// **'Editing message'**
  String get editingMessage;

  /// No description provided for @fileActions.
  ///
  /// In en, this message translates to:
  /// **'Actions for {name}'**
  String fileActions(String name);

  /// No description provided for @fileRefused.
  ///
  /// In en, this message translates to:
  /// **'The file was refused and not sent.'**
  String get fileRefused;

  /// No description provided for @fileSaved.
  ///
  /// In en, this message translates to:
  /// **'File saved'**
  String get fileSaved;

  /// No description provided for @fileTooLargeFor.
  ///
  /// In en, this message translates to:
  /// **'This file is too large. The limit is {limit}.'**
  String fileTooLargeFor(String limit);

  /// No description provided for @fromCamera.
  ///
  /// In en, this message translates to:
  /// **'Camera'**
  String get fromCamera;

  /// No description provided for @fromFiles.
  ///
  /// In en, this message translates to:
  /// **'File'**
  String get fromFiles;

  /// No description provided for @fromGallery.
  ///
  /// In en, this message translates to:
  /// **'Photos and videos'**
  String get fromGallery;

  /// No description provided for @group.
  ///
  /// In en, this message translates to:
  /// **'Group'**
  String get group;

  /// No description provided for @groupHint.
  ///
  /// In en, this message translates to:
  /// **'Everyone in a group can write.'**
  String get groupHint;

  /// No description provided for @groupName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get groupName;

  /// No description provided for @handleNotFound.
  ///
  /// In en, this message translates to:
  /// **'Nobody with this handle.'**
  String get handleNotFound;

  /// No description provided for @lastSeen.
  ///
  /// In en, this message translates to:
  /// **'last seen {time}'**
  String lastSeen(String time);

  /// No description provided for @leaveButton.
  ///
  /// In en, this message translates to:
  /// **'Leave'**
  String get leaveButton;

  /// No description provided for @leaveChannel.
  ///
  /// In en, this message translates to:
  /// **'Leave channel'**
  String get leaveChannel;

  /// No description provided for @leaveConfirm.
  ///
  /// In en, this message translates to:
  /// **'Leave this conversation?'**
  String get leaveConfirm;

  /// No description provided for @leaveGroup.
  ///
  /// In en, this message translates to:
  /// **'Leave group'**
  String get leaveGroup;

  /// No description provided for @likeButton.
  ///
  /// In en, this message translates to:
  /// **'Send a like'**
  String get likeButton;

  /// No description provided for @linkNotOpened.
  ///
  /// In en, this message translates to:
  /// **'The link couldn\'t be opened.'**
  String get linkNotOpened;

  /// No description provided for @loadOlder.
  ///
  /// In en, this message translates to:
  /// **'Load older messages'**
  String get loadOlder;

  /// No description provided for @makeAdmin.
  ///
  /// In en, this message translates to:
  /// **'Make admin'**
  String get makeAdmin;

  /// No description provided for @memberActions.
  ///
  /// In en, this message translates to:
  /// **'Actions for {name}'**
  String memberActions(String name);

  /// No description provided for @memberCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 member} other{{count} members}}'**
  String memberCount(int count);

  /// No description provided for @messageDeleted.
  ///
  /// In en, this message translates to:
  /// **'This message was deleted'**
  String get messageDeleted;

  /// No description provided for @messageEdited.
  ///
  /// In en, this message translates to:
  /// **'edited'**
  String get messageEdited;

  /// No description provided for @messageFile.
  ///
  /// In en, this message translates to:
  /// **'File'**
  String get messageFile;

  /// No description provided for @messagePhoto.
  ///
  /// In en, this message translates to:
  /// **'Photo'**
  String get messagePhoto;

  /// No description provided for @messageUnknown.
  ///
  /// In en, this message translates to:
  /// **'This message needs a newer version of the app.'**
  String get messageUnknown;

  /// No description provided for @messageVideo.
  ///
  /// In en, this message translates to:
  /// **'Video'**
  String get messageVideo;

  /// No description provided for @messageVoice.
  ///
  /// In en, this message translates to:
  /// **'Voice message'**
  String get messageVoice;

  /// No description provided for @microphoneRefused.
  ///
  /// In en, this message translates to:
  /// **'Without the microphone no voice message can be recorded. You can allow it in the phone\'s settings.'**
  String get microphoneRefused;

  /// No description provided for @newChannel.
  ///
  /// In en, this message translates to:
  /// **'New channel'**
  String get newChannel;

  /// No description provided for @newChat.
  ///
  /// In en, this message translates to:
  /// **'New chat'**
  String get newChat;

  /// No description provided for @newConversation.
  ///
  /// In en, this message translates to:
  /// **'New conversation'**
  String get newConversation;

  /// No description provided for @newGroup.
  ///
  /// In en, this message translates to:
  /// **'New group'**
  String get newGroup;

  /// No description provided for @noMessages.
  ///
  /// In en, this message translates to:
  /// **'No messages yet'**
  String get noMessages;

  /// No description provided for @offline.
  ///
  /// In en, this message translates to:
  /// **'offline'**
  String get offline;

  /// No description provided for @online.
  ///
  /// In en, this message translates to:
  /// **'online'**
  String get online;

  /// No description provided for @pauseButton.
  ///
  /// In en, this message translates to:
  /// **'Pause'**
  String get pauseButton;

  /// No description provided for @pauseRecording.
  ///
  /// In en, this message translates to:
  /// **'Pause recording'**
  String get pauseRecording;

  /// No description provided for @permissionRefused.
  ///
  /// In en, this message translates to:
  /// **'The app isn\'t allowed to do this. You can allow it in the phone\'s settings.'**
  String get permissionRefused;

  /// No description provided for @playButton.
  ///
  /// In en, this message translates to:
  /// **'Play'**
  String get playButton;

  /// No description provided for @playbackSpeed.
  ///
  /// In en, this message translates to:
  /// **'Playback speed {speed}×'**
  String playbackSpeed(String speed);

  /// No description provided for @poke.
  ///
  /// In en, this message translates to:
  /// **'Poke'**
  String get poke;

  /// No description provided for @pokeSent.
  ///
  /// In en, this message translates to:
  /// **'Poke sent'**
  String get pokeSent;

  /// No description provided for @pokedBy.
  ///
  /// In en, this message translates to:
  /// **'{name} poked you'**
  String pokedBy(String name);

  /// No description provided for @quoteUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Message not available'**
  String get quoteUnavailable;

  /// No description provided for @recordVoice.
  ///
  /// In en, this message translates to:
  /// **'Record a voice message'**
  String get recordVoice;

  /// No description provided for @recording.
  ///
  /// In en, this message translates to:
  /// **'Recording'**
  String get recording;

  /// No description provided for @recordingConfirm.
  ///
  /// In en, this message translates to:
  /// **'I understand'**
  String get recordingConfirm;

  /// No description provided for @recordingOffBody.
  ///
  /// In en, this message translates to:
  /// **'Calls are no longer recorded. Earlier recordings are kept according to the organization\'s policy.'**
  String get recordingOffBody;

  /// No description provided for @recordingOffTitle.
  ///
  /// In en, this message translates to:
  /// **'Calls are no longer recorded'**
  String get recordingOffTitle;

  /// No description provided for @recordingOnBody.
  ///
  /// In en, this message translates to:
  /// **'Calls in this organization are now recorded. Only the organization\'s owners can access recordings.'**
  String get recordingOnBody;

  /// No description provided for @recordingOnTitle.
  ///
  /// In en, this message translates to:
  /// **'Calls are now recorded'**
  String get recordingOnTitle;

  /// No description provided for @removeAdmin.
  ///
  /// In en, this message translates to:
  /// **'Remove admin'**
  String get removeAdmin;

  /// No description provided for @removeButton.
  ///
  /// In en, this message translates to:
  /// **'Remove'**
  String get removeButton;

  /// No description provided for @removeContact.
  ///
  /// In en, this message translates to:
  /// **'Remove {name} from contacts'**
  String removeContact(String name);

  /// No description provided for @removeMemberConfirm.
  ///
  /// In en, this message translates to:
  /// **'Remove {name}?'**
  String removeMemberConfirm(String name);

  /// No description provided for @removePicture.
  ///
  /// In en, this message translates to:
  /// **'Remove picture'**
  String get removePicture;

  /// No description provided for @renameButton.
  ///
  /// In en, this message translates to:
  /// **'Rename'**
  String get renameButton;

  /// No description provided for @reply.
  ///
  /// In en, this message translates to:
  /// **'Reply'**
  String get reply;

  /// No description provided for @replyingTo.
  ///
  /// In en, this message translates to:
  /// **'Replying to {name}'**
  String replyingTo(String name);

  /// No description provided for @resumeRecording.
  ///
  /// In en, this message translates to:
  /// **'Resume recording'**
  String get resumeRecording;

  /// No description provided for @reviewRecording.
  ///
  /// In en, this message translates to:
  /// **'Stop and review'**
  String get reviewRecording;

  /// No description provided for @saveFile.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get saveFile;

  /// No description provided for @searchHint.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get searchHint;

  /// No description provided for @searchNothing.
  ///
  /// In en, this message translates to:
  /// **'No results'**
  String get searchNothing;

  /// No description provided for @sendButton.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get sendButton;

  /// No description provided for @shareFile.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get shareFile;

  /// No description provided for @slideToCancel.
  ///
  /// In en, this message translates to:
  /// **'Slide to cancel'**
  String get slideToCancel;

  /// No description provided for @statusChecking.
  ///
  /// In en, this message translates to:
  /// **'Being checked for viruses'**
  String get statusChecking;

  /// No description provided for @statusDelivered.
  ///
  /// In en, this message translates to:
  /// **'Delivered'**
  String get statusDelivered;

  /// No description provided for @statusRead.
  ///
  /// In en, this message translates to:
  /// **'Read'**
  String get statusRead;

  /// No description provided for @statusSending.
  ///
  /// In en, this message translates to:
  /// **'Sending'**
  String get statusSending;

  /// No description provided for @statusSent.
  ///
  /// In en, this message translates to:
  /// **'Sent'**
  String get statusSent;

  /// No description provided for @statusWaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting for a connection'**
  String get statusWaiting;

  /// No description provided for @typing.
  ///
  /// In en, this message translates to:
  /// **'typing…'**
  String get typing;

  /// No description provided for @typingOne.
  ///
  /// In en, this message translates to:
  /// **'{name} is typing…'**
  String typingOne(String name);

  /// No description provided for @unreadCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =0{No unread messages} =1{1 unread message} other{{count} unread messages}}'**
  String unreadCount(int count);

  /// No description provided for @videoFailed.
  ///
  /// In en, this message translates to:
  /// **'The video can\'t be played.'**
  String get videoFailed;

  /// No description provided for @voiceHoldHint.
  ///
  /// In en, this message translates to:
  /// **'Hold to record, release to send'**
  String get voiceHoldHint;

  /// No description provided for @voicePosition.
  ///
  /// In en, this message translates to:
  /// **'Position in the voice message'**
  String get voicePosition;

  /// No description provided for @writeMessage.
  ///
  /// In en, this message translates to:
  /// **'Write a message…'**
  String get writeMessage;

  /// No description provided for @errorPasswordNeeded.
  ///
  /// In en, this message translates to:
  /// **'Sign in with your password.'**
  String get errorPasswordNeeded;

  /// No description provided for @errorSecondFactorNeeded.
  ///
  /// In en, this message translates to:
  /// **'This needs the second step of signing in.'**
  String get errorSecondFactorNeeded;

  /// No description provided for @errorConfirmationFailed.
  ///
  /// In en, this message translates to:
  /// **'The password or the code is wrong.'**
  String get errorConfirmationFailed;

  /// No description provided for @errorMailServerMissing.
  ///
  /// In en, this message translates to:
  /// **'No emails can be sent at the moment.'**
  String get errorMailServerMissing;

  /// No description provided for @errorFileStorageUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Files can\'t be stored or read at the moment.'**
  String get errorFileStorageUnavailable;

  /// No description provided for @errorIdempotencyKeyReused.
  ///
  /// In en, this message translates to:
  /// **'This was already sent with other content.'**
  String get errorIdempotencyKeyReused;

  /// No description provided for @errorOrganizationLimitReached.
  ///
  /// In en, this message translates to:
  /// **'No further organization is possible.'**
  String get errorOrganizationLimitReached;

  /// No description provided for @errorOrganizationSlugTaken.
  ///
  /// In en, this message translates to:
  /// **'Another organization has this short name.'**
  String get errorOrganizationSlugTaken;

  /// No description provided for @errorCustomerNotFound.
  ///
  /// In en, this message translates to:
  /// **'Customer not found.'**
  String get errorCustomerNotFound;

  /// No description provided for @errorCustomerOwnerActive.
  ///
  /// In en, this message translates to:
  /// **'The owner has signed in already.'**
  String get errorCustomerOwnerActive;

  /// No description provided for @errorCustomerLimitBelowOrganizations.
  ///
  /// In en, this message translates to:
  /// **'The customer has more organizations than that.'**
  String get errorCustomerLimitBelowOrganizations;

  /// No description provided for @errorPlatformUserNotFound.
  ///
  /// In en, this message translates to:
  /// **'User not found.'**
  String get errorPlatformUserNotFound;

  /// No description provided for @errorPlatformUserSelfBan.
  ///
  /// In en, this message translates to:
  /// **'You can\'t block yourself.'**
  String get errorPlatformUserSelfBan;

  /// No description provided for @errorMailHostNotAllowed.
  ///
  /// In en, this message translates to:
  /// **'This mail server can\'t be used.'**
  String get errorMailHostNotAllowed;

  /// No description provided for @errorMailPasswordRequired.
  ///
  /// In en, this message translates to:
  /// **'The mail server needs its password.'**
  String get errorMailPasswordRequired;

  /// No description provided for @errorMailTestFailed.
  ///
  /// In en, this message translates to:
  /// **'The test email wasn\'t sent.'**
  String get errorMailTestFailed;

  /// No description provided for @errorJobNotFound.
  ///
  /// In en, this message translates to:
  /// **'Job not found.'**
  String get errorJobNotFound;

  /// No description provided for @errorJobNotFailed.
  ///
  /// In en, this message translates to:
  /// **'The job has not failed.'**
  String get errorJobNotFailed;

  /// No description provided for @errorAccountInOtherCustomer.
  ///
  /// In en, this message translates to:
  /// **'This person belongs to another customer.'**
  String get errorAccountInOtherCustomer;

  /// No description provided for @errorInvitationNotPending.
  ///
  /// In en, this message translates to:
  /// **'This invitation can\'t be used any more.'**
  String get errorInvitationNotPending;

  /// No description provided for @errorInvitationOtherAddress.
  ///
  /// In en, this message translates to:
  /// **'This invitation is for another email address.'**
  String get errorInvitationOtherAddress;

  /// No description provided for @jumpToNewest.
  ///
  /// In en, this message translates to:
  /// **'Jump to the newest message'**
  String get jumpToNewest;

  /// No description provided for @emojiButton.
  ///
  /// In en, this message translates to:
  /// **'Emoji'**
  String get emojiButton;

  /// No description provided for @errorContactsFull.
  ///
  /// In en, this message translates to:
  /// **'Your contact list is full.'**
  String get errorContactsFull;

  /// No description provided for @callIncomingVoice.
  ///
  /// In en, this message translates to:
  /// **'Incoming voice call'**
  String get callIncomingVoice;

  /// No description provided for @callIncomingVideo.
  ///
  /// In en, this message translates to:
  /// **'Incoming video call'**
  String get callIncomingVideo;

  /// No description provided for @callGroupVoice.
  ///
  /// In en, this message translates to:
  /// **'Group voice call'**
  String get callGroupVoice;

  /// No description provided for @callGroupVideo.
  ///
  /// In en, this message translates to:
  /// **'Group video call'**
  String get callGroupVideo;

  /// No description provided for @callRinging.
  ///
  /// In en, this message translates to:
  /// **'Ringing…'**
  String get callRinging;

  /// No description provided for @callReconnecting.
  ///
  /// In en, this message translates to:
  /// **'Reconnecting…'**
  String get callReconnecting;

  /// No description provided for @callAccept.
  ///
  /// In en, this message translates to:
  /// **'Accept'**
  String get callAccept;

  /// No description provided for @callDecline.
  ///
  /// In en, this message translates to:
  /// **'Decline'**
  String get callDecline;

  /// No description provided for @callHangUp.
  ///
  /// In en, this message translates to:
  /// **'Hang up'**
  String get callHangUp;

  /// No description provided for @callLeave.
  ///
  /// In en, this message translates to:
  /// **'Leave call'**
  String get callLeave;

  /// No description provided for @callMute.
  ///
  /// In en, this message translates to:
  /// **'Mute'**
  String get callMute;

  /// No description provided for @callUnmute.
  ///
  /// In en, this message translates to:
  /// **'Unmute'**
  String get callUnmute;

  /// No description provided for @callCamera.
  ///
  /// In en, this message translates to:
  /// **'Camera'**
  String get callCamera;

  /// No description provided for @callSwitchCamera.
  ///
  /// In en, this message translates to:
  /// **'Switch camera'**
  String get callSwitchCamera;

  /// No description provided for @callSpeaker.
  ///
  /// In en, this message translates to:
  /// **'Speaker'**
  String get callSpeaker;

  /// No description provided for @callShareScreen.
  ///
  /// In en, this message translates to:
  /// **'Share screen'**
  String get callShareScreen;

  /// No description provided for @callStopShare.
  ///
  /// In en, this message translates to:
  /// **'Stop sharing'**
  String get callStopShare;

  /// No description provided for @callYouShare.
  ///
  /// In en, this message translates to:
  /// **'You are sharing your screen. Everyone in the call can see it.'**
  String get callYouShare;

  /// No description provided for @callSharesScreen.
  ///
  /// In en, this message translates to:
  /// **'{name} is sharing their screen'**
  String callSharesScreen(String name);

  /// No description provided for @callMinimise.
  ///
  /// In en, this message translates to:
  /// **'Minimize'**
  String get callMinimise;

  /// No description provided for @callReturn.
  ///
  /// In en, this message translates to:
  /// **'Return to the call'**
  String get callReturn;

  /// No description provided for @callPeople.
  ///
  /// In en, this message translates to:
  /// **'Participants'**
  String get callPeople;

  /// No description provided for @callYou.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get callYou;

  /// No description provided for @callMicOn.
  ///
  /// In en, this message translates to:
  /// **'Microphone on'**
  String get callMicOn;

  /// No description provided for @callMicOff.
  ///
  /// In en, this message translates to:
  /// **'Microphone off'**
  String get callMicOff;

  /// No description provided for @callCameraPicture.
  ///
  /// In en, this message translates to:
  /// **'Video of {name}'**
  String callCameraPicture(String name);

  /// No description provided for @callScreenPicture.
  ///
  /// In en, this message translates to:
  /// **'Screen of {name}'**
  String callScreenPicture(String name);

  /// No description provided for @callPersonActions.
  ///
  /// In en, this message translates to:
  /// **'Options for {name}'**
  String callPersonActions(String name);

  /// No description provided for @callMutePerson.
  ///
  /// In en, this message translates to:
  /// **'Mute {name}'**
  String callMutePerson(String name);

  /// No description provided for @callStopCamera.
  ///
  /// In en, this message translates to:
  /// **'Turn off the camera of {name}'**
  String callStopCamera(String name);

  /// No description provided for @callStopScreen.
  ///
  /// In en, this message translates to:
  /// **'Stop the screen share of {name}'**
  String callStopScreen(String name);

  /// No description provided for @callRemovePerson.
  ///
  /// In en, this message translates to:
  /// **'Remove {name} from the call'**
  String callRemovePerson(String name);

  /// No description provided for @callRemoveConfirm.
  ///
  /// In en, this message translates to:
  /// **'Remove {name} from the call?'**
  String callRemoveConfirm(String name);

  /// No description provided for @callEndForAll.
  ///
  /// In en, this message translates to:
  /// **'End call for everyone'**
  String get callEndForAll;

  /// No description provided for @callEndForAllConfirm.
  ///
  /// In en, this message translates to:
  /// **'End the call for everyone?'**
  String get callEndForAllConfirm;

  /// No description provided for @callRecordingActive.
  ///
  /// In en, this message translates to:
  /// **'Recording'**
  String get callRecordingActive;

  /// No description provided for @callRecordedNotice.
  ///
  /// In en, this message translates to:
  /// **'This call is recorded. Only the owners of the organization can access recordings.'**
  String get callRecordedNotice;

  /// No description provided for @callRecordedTitle.
  ///
  /// In en, this message translates to:
  /// **'This call is recorded'**
  String get callRecordedTitle;

  /// No description provided for @callContinue.
  ///
  /// In en, this message translates to:
  /// **'Join call'**
  String get callContinue;

  /// No description provided for @callRunning.
  ///
  /// In en, this message translates to:
  /// **'Call in progress'**
  String get callRunning;

  /// No description provided for @callPeopleCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 participant} other{{count} participants}}'**
  String callPeopleCount(int count);

  /// No description provided for @callJoin.
  ///
  /// In en, this message translates to:
  /// **'Join'**
  String get callJoin;

  /// No description provided for @callOverEnded.
  ///
  /// In en, this message translates to:
  /// **'Call ended'**
  String get callOverEnded;

  /// No description provided for @callOverRejected.
  ///
  /// In en, this message translates to:
  /// **'Call declined'**
  String get callOverRejected;

  /// No description provided for @callOverNoAnswer.
  ///
  /// In en, this message translates to:
  /// **'No answer'**
  String get callOverNoAnswer;

  /// No description provided for @callOverElsewhere.
  ///
  /// In en, this message translates to:
  /// **'Answered on another device'**
  String get callOverElsewhere;

  /// No description provided for @callOverFailed.
  ///
  /// In en, this message translates to:
  /// **'Call dropped'**
  String get callOverFailed;

  /// No description provided for @callOverModerator.
  ///
  /// In en, this message translates to:
  /// **'The call was ended for everyone'**
  String get callOverModerator;

  /// No description provided for @callOverRemoved.
  ///
  /// In en, this message translates to:
  /// **'You were removed from the call'**
  String get callOverRemoved;

  /// No description provided for @callNoAnswerVoice.
  ///
  /// In en, this message translates to:
  /// **'Voice call, no answer'**
  String get callNoAnswerVoice;

  /// No description provided for @callNoAnswerVideo.
  ///
  /// In en, this message translates to:
  /// **'Video call, no answer'**
  String get callNoAnswerVideo;

  /// No description provided for @callStartAgain.
  ///
  /// In en, this message translates to:
  /// **'Call {name} again'**
  String callStartAgain(String name);

  /// No description provided for @callOngoingNotification.
  ///
  /// In en, this message translates to:
  /// **'Call in progress'**
  String get callOngoingNotification;

  /// No description provided for @callChannel.
  ///
  /// In en, this message translates to:
  /// **'Calls'**
  String get callChannel;

  /// No description provided for @messagesChannel.
  ///
  /// In en, this message translates to:
  /// **'Messages'**
  String get messagesChannel;

  /// No description provided for @pushTitle.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get pushTitle;

  /// No description provided for @pushAskTitle.
  ///
  /// In en, this message translates to:
  /// **'Turn on notifications?'**
  String get pushAskTitle;

  /// No description provided for @pushAskBody.
  ///
  /// In en, this message translates to:
  /// **'Then you learn of new messages and calls while the app is closed. They are delivered through the notification service of Google or Apple.'**
  String get pushAskBody;

  /// No description provided for @pushAllow.
  ///
  /// In en, this message translates to:
  /// **'Turn on'**
  String get pushAllow;

  /// No description provided for @pushLater.
  ///
  /// In en, this message translates to:
  /// **'Not now'**
  String get pushLater;

  /// No description provided for @pushSwitchHint.
  ///
  /// In en, this message translates to:
  /// **'New messages and calls while the app is closed'**
  String get pushSwitchHint;

  /// No description provided for @pushUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Notifications aren\'t set up for this app.'**
  String get pushUnavailable;

  /// No description provided for @pushDenied.
  ///
  /// In en, this message translates to:
  /// **'The phone blocks notifications of this app. Allow them in the phone\'s settings.'**
  String get pushDenied;

  /// No description provided for @pushFailed.
  ///
  /// In en, this message translates to:
  /// **'Notifications could not be turned on. Try again later.'**
  String get pushFailed;

  /// No description provided for @errorSecondStepRequired.
  ///
  /// In en, this message translates to:
  /// **'A second step is needed here.'**
  String get errorSecondStepRequired;

  /// No description provided for @errorCustomerNameWrong.
  ///
  /// In en, this message translates to:
  /// **'The name doesn’t match the customer.'**
  String get errorCustomerNameWrong;

  /// No description provided for @errorCustomerDeleted.
  ///
  /// In en, this message translates to:
  /// **'This customer is deleted.'**
  String get errorCustomerDeleted;

  /// No description provided for @errorCustomerNotDeleted.
  ///
  /// In en, this message translates to:
  /// **'This customer isn’t deleted.'**
  String get errorCustomerNotDeleted;

  /// No description provided for @errorCustomerErased.
  ///
  /// In en, this message translates to:
  /// **'This customer is erased for good.'**
  String get errorCustomerErased;

  /// No description provided for @errorSubscriptionEnded.
  ///
  /// In en, this message translates to:
  /// **'The subscription of your organization has ended.'**
  String get errorSubscriptionEnded;

  /// No description provided for @errorFeatureNotInPlan.
  ///
  /// In en, this message translates to:
  /// **'Your plan doesn’t include this.'**
  String get errorFeatureNotInPlan;

  /// No description provided for @errorPlanNotFound.
  ///
  /// In en, this message translates to:
  /// **'This plan doesn’t exist.'**
  String get errorPlanNotFound;

  /// No description provided for @errorPlanNameTaken.
  ///
  /// In en, this message translates to:
  /// **'A plan with this name exists already.'**
  String get errorPlanNameTaken;

  /// No description provided for @errorPlanInUse.
  ///
  /// In en, this message translates to:
  /// **'This plan is in use.'**
  String get errorPlanInUse;

  /// No description provided for @errorPlanIsDefault.
  ///
  /// In en, this message translates to:
  /// **'This is the default plan.'**
  String get errorPlanIsDefault;

  /// No description provided for @errorPlanRetired.
  ///
  /// In en, this message translates to:
  /// **'This plan isn’t offered any more.'**
  String get errorPlanRetired;

  /// No description provided for @errorCustomerAbovePlan.
  ///
  /// In en, this message translates to:
  /// **'The customer uses more than this plan allows.'**
  String get errorCustomerAbovePlan;

  /// No description provided for @errorPaymentNotFound.
  ///
  /// In en, this message translates to:
  /// **'This payment doesn’t exist.'**
  String get errorPaymentNotFound;

  /// No description provided for @errorPaymentNotNewest.
  ///
  /// In en, this message translates to:
  /// **'Only the newest payment can be removed.'**
  String get errorPaymentNotNewest;

  /// No description provided for @secondStepSetupTitle.
  ///
  /// In en, this message translates to:
  /// **'Set up a second step'**
  String get secondStepSetupTitle;

  /// No description provided for @secondStepSetupText.
  ///
  /// In en, this message translates to:
  /// **'Your organization asks everybody for a second step at the sign-in. Confirm your password, then set it up to go on.'**
  String get secondStepSetupText;

  /// No description provided for @secondStepAgainText.
  ///
  /// In en, this message translates to:
  /// **'This sign-in was made without your second step. Sign in again with it.'**
  String get secondStepAgainText;

  /// No description provided for @secondStepSignInAgain.
  ///
  /// In en, this message translates to:
  /// **'Sign in again'**
  String get secondStepSignInAgain;

  /// No description provided for @secondStepWorkIn.
  ///
  /// In en, this message translates to:
  /// **'Work in {name}'**
  String secondStepWorkIn(String name);

  /// No description provided for @secondStepCardTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign-in with a second step'**
  String get secondStepCardTitle;

  /// No description provided for @secondStepEnableText.
  ///
  /// In en, this message translates to:
  /// **'Confirm your password. Then connect your authenticator app.'**
  String get secondStepEnableText;

  /// No description provided for @secondStepIsOn.
  ///
  /// In en, this message translates to:
  /// **'The second step is on.'**
  String get secondStepIsOn;

  /// No description provided for @secondStepIsOff.
  ///
  /// In en, this message translates to:
  /// **'The second step is off.'**
  String get secondStepIsOff;

  /// No description provided for @secondStepTurnOn.
  ///
  /// In en, this message translates to:
  /// **'Turn on'**
  String get secondStepTurnOn;

  /// No description provided for @secondStepTurnOff.
  ///
  /// In en, this message translates to:
  /// **'Turn off'**
  String get secondStepTurnOff;

  /// No description provided for @secondStepTurnOffText.
  ///
  /// In en, this message translates to:
  /// **'Then your password alone is enough to sign in.'**
  String get secondStepTurnOffText;

  /// No description provided for @secondStepNewCodes.
  ///
  /// In en, this message translates to:
  /// **'New recovery codes'**
  String get secondStepNewCodes;

  /// No description provided for @secondStepNewCodesText.
  ///
  /// In en, this message translates to:
  /// **'Your old recovery codes stop working.'**
  String get secondStepNewCodesText;

  /// No description provided for @secondStepKeyText.
  ///
  /// In en, this message translates to:
  /// **'Add this key to your authenticator app. Then enter the 6 digits that it shows.'**
  String get secondStepKeyText;

  /// No description provided for @secondStepCopyKey.
  ///
  /// In en, this message translates to:
  /// **'Copy the key'**
  String get secondStepCopyKey;

  /// No description provided for @secondStepOpenApp.
  ///
  /// In en, this message translates to:
  /// **'Open the authenticator app'**
  String get secondStepOpenApp;

  /// No description provided for @secondStepNoApp.
  ///
  /// In en, this message translates to:
  /// **'No authenticator app was found. Install one, then add the key.'**
  String get secondStepNoApp;

  /// No description provided for @secondStepCodesTitle.
  ///
  /// In en, this message translates to:
  /// **'Keep your recovery codes'**
  String get secondStepCodesTitle;

  /// No description provided for @secondStepCodesText.
  ///
  /// In en, this message translates to:
  /// **'With one of them you can sign in without your authenticator app. They are shown only now.'**
  String get secondStepCodesText;

  /// No description provided for @secondStepCodesSaved.
  ///
  /// In en, this message translates to:
  /// **'I saved them'**
  String get secondStepCodesSaved;

  /// No description provided for @unknownPerson.
  ///
  /// In en, this message translates to:
  /// **'Unknown user'**
  String get unknownPerson;

  /// No description provided for @callsAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get callsAll;

  /// No description provided for @callsMissed.
  ///
  /// In en, this message translates to:
  /// **'Missed'**
  String get callsMissed;

  /// No description provided for @callsNoneMissed.
  ///
  /// In en, this message translates to:
  /// **'No missed calls'**
  String get callsNoneMissed;

  /// No description provided for @readOnlyNotice.
  ///
  /// In en, this message translates to:
  /// **'The plan has ended. Everything can be read, and nothing can be changed or sent.'**
  String get readOnlyNotice;

  /// No description provided for @readOnlyHint.
  ///
  /// In en, this message translates to:
  /// **'Not possible: the plan has ended and everything is read-only.'**
  String get readOnlyHint;

  /// No description provided for @planReminder.
  ///
  /// In en, this message translates to:
  /// **'The paid time ended on {date}. From {until} everything is read-only.'**
  String planReminder(String date, String until);

  /// No description provided for @chatExport.
  ///
  /// In en, this message translates to:
  /// **'Export chat'**
  String get chatExport;

  /// No description provided for @fileNoApp.
  ///
  /// In en, this message translates to:
  /// **'No app on this phone can open this file.'**
  String get fileNoApp;

  /// No description provided for @fileNotOpened.
  ///
  /// In en, this message translates to:
  /// **'The file couldn\'t be opened.'**
  String get fileNotOpened;

  /// No description provided for @messageNotSent.
  ///
  /// In en, this message translates to:
  /// **'Not sent'**
  String get messageNotSent;

  /// No description provided for @uploadPercent.
  ///
  /// In en, this message translates to:
  /// **'{percent}%'**
  String uploadPercent(int percent);

  /// No description provided for @removeContactConfirm.
  ///
  /// In en, this message translates to:
  /// **'Remove {name} from contacts?'**
  String removeContactConfirm(String name);

  /// No description provided for @peopleSelected.
  ///
  /// In en, this message translates to:
  /// **'{count} selected'**
  String peopleSelected(int count);

  /// No description provided for @signedOutPlain.
  ///
  /// In en, this message translates to:
  /// **'You were signed out.'**
  String get signedOutPlain;

  /// No description provided for @signedOutElsewhere.
  ///
  /// In en, this message translates to:
  /// **'You signed in on another device.'**
  String get signedOutElsewhere;

  /// No description provided for @signedOutByAdmin.
  ///
  /// In en, this message translates to:
  /// **'An administrator signed you out.'**
  String get signedOutByAdmin;

  /// No description provided for @signedOutBlocked.
  ///
  /// In en, this message translates to:
  /// **'Your account was blocked.'**
  String get signedOutBlocked;

  /// No description provided for @signedOutMembership.
  ///
  /// In en, this message translates to:
  /// **'You are no longer a member of this organization.'**
  String get signedOutMembership;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'en', 'ku', 'tr'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'en':
      return AppLocalizationsEn();
    case 'ku':
      return AppLocalizationsKu();
    case 'tr':
      return AppLocalizationsTr();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
