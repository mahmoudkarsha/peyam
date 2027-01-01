/// The addresses of the app. Links in emails use the same as the web app.
abstract final class Routes {
  /// While the stored login is looked at.
  static const splash = '/splash';

  /// Email and password.
  static const signIn = '/sign-in';

  /// The code of the authenticator app.
  static const secondStep = '/sign-in/second-step';

  /// Where `SECOND_STEP_REQUIRED` leads: setting one up.
  static const secondStepSetup = '/second-step';

  /// Asks for the link to a new password.
  static const forgotPassword = '/sign-in/forgot';

  /// The link of that email, with `?token=`.
  static const resetPassword = '/reset-password';

  /// Creating an account, with `?invite=` from an account invitation.
  static const signUp = '/sign-up';

  /// Pasting an invitation link.
  static const invite = '/invite';

  /// One invitation into an organization.
  static String invitation(String token) =>
      '$invite/${Uri.encodeComponent(token)}';

  /// Replacing a temporary password.
  static const changePassword = '/change-password';

  /// Choosing one of several organizations.
  static const organizations = '/organizations';

  /// The chats.
  static const chats = '/chats';

  /// One conversation.
  static String conversation(String id) => '$chats/${Uri.encodeComponent(id)}';

  /// Everything about a conversation.
  static String conversationInfo(String id) => '${conversation(id)}/info';

  /// A new group, or with `?type=channel` a new channel.
  static const newGroup = '/chats/new-group';

  /// The contacts.
  static const contacts = '/contacts';

  /// The calls.
  static const calls = '/calls';

  /// The settings.
  static const settings = '/settings';

  /// The own account.
  static const account = '/settings/account';

  /// Turning the second step on and off.
  static const secondStepSettings = '/settings/second-step';

  /// Where the person is signed in.
  static const logins = '/settings/logins';
}
