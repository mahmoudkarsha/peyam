import 'me.dart';

/// Where the person stands on the way into the app.
sealed class Session {
  const Session();
}

/// The stored login is being looked at.
final class SessionLoading extends Session {
  /// At the start.
  const SessionLoading();
}

/// The login couldn't be looked at: no connection, or the API refused.
final class SessionFailed extends Session {
  /// Offers to try again.
  const SessionFailed({required this.noConnection, this.code});

  /// No answer came at all.
  final bool noConnection;

  /// The API's code, when it answered.
  final String? code;
}

/// Nobody is signed in.
final class SignedOut extends Session {
  /// [ended] says that the login was ended from outside.
  const SignedOut({this.ended = false});

  /// Whether the person didn't sign out themselves.
  final bool ended;
}

/// The password was right; the second step is missing.
final class SecondStepNeeded extends Session {
  /// After sign-in of a person with a second step.
  const SecondStepNeeded();
}

/// The password is a temporary one and must be replaced first.
final class NewPasswordNeeded extends Session {
  /// Nothing else works until it is changed.
  const NewPasswordNeeded();
}

/// The organization asks for a second step, and this login can't be used until
/// there is one.
final class SecondStepSetupNeeded extends Session {
  /// Only the setup, another organization and the way out are open.
  const SecondStepSetupNeeded(this.me);

  /// Who it is. With `me.hasSecondStep` the login was made without it.
  final Me me;
}

/// The person is in.
final class SignedIn extends Session {
  /// Everything is known.
  const SignedIn(this.me);

  /// Who it is.
  final Me me;
}
