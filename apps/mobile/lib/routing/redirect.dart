import 'package:mobile/domain/models/session.dart';
import 'package:mobile/routing/routes.dart';

/// The screen that the [session] allows instead of [uri], or null when [uri]
/// is fine. Deep links of emails stay open for whoever may use them.
String? redirectFor(Session session, Uri uri, {String? pendingInvitation}) {
  final path = uri.path;
  final from = uri.queryParameters['from'];
  if (session is SessionLoading || session is SessionFailed) {
    // The link that opened the app waits until the login has been looked at.
    return path == Routes.splash
        ? null
        : Uri(
            path: Routes.splash,
            queryParameters: {'from': uri.toString()},
          ).toString();
  }
  if (path == Routes.splash && from != null) return from;
  // Somebody left to sign in for an invitation, and is now in.
  if (session is SignedIn &&
      pendingInvitation != null &&
      path != Routes.invitation(pendingInvitation)) {
    return Routes.invitation(pendingInvitation);
  }
  final isInvitation = path == Routes.invite || path.startsWith('/invite/');
  final isPublic =
      isInvitation ||
      path == Routes.signIn ||
      path == Routes.forgotPassword ||
      path == Routes.resetPassword ||
      path == Routes.signUp;
  String? only(String screen) => path == screen ? null : screen;

  return switch (session) {
    SessionLoading() || SessionFailed() => null,
    SignedOut() => isPublic ? null : Routes.signIn,
    SecondStepNeeded() => only(Routes.secondStep),
    NewPasswordNeeded() => only(Routes.changePassword),
    SecondStepSetupNeeded() => only(Routes.secondStepSetup),
    SignedIn(:final me) =>
      isInvitation || path == Routes.resetPassword
          ? null
          : me.activeOrganization == null
          ? only(Routes.organizations)
          : path == Routes.organizations && me.canSwitch
          ? null
          : isPublic ||
                path == Routes.splash ||
                path == Routes.secondStep ||
                path == Routes.secondStepSetup ||
                path == Routes.changePassword ||
                path == Routes.organizations ||
                path == '/'
          ? Routes.chats
          : null,
  };
}
