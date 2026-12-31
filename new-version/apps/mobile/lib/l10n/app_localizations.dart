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
/// import 'l10n/app_localizations.dart';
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
