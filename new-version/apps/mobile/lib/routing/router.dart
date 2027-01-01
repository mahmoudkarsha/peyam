import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/data/repositories/registration/registration_repository.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/routing/app_layout.dart';
import 'package:mobile/routing/redirect.dart';
import 'package:mobile/routing/routes.dart';
import 'package:mobile/ui/authentication/widgets/forgot_password_screen.dart';
import 'package:mobile/ui/authentication/widgets/new_password_screen.dart';
import 'package:mobile/ui/authentication/widgets/second_step_screen.dart';
import 'package:mobile/ui/authentication/widgets/sign_in_screen.dart';
import 'package:mobile/ui/authentication/widgets/splash_screen.dart';
import 'package:mobile/ui/authentication/widgets/temporary_password_screen.dart';
import 'package:mobile/ui/calls/widgets/calls_screen.dart';
import 'package:mobile/ui/chats/widgets/chats_screen.dart';
import 'package:mobile/ui/contacts/widgets/contacts_screen.dart';
import 'package:mobile/ui/core/ui/not_found_screen.dart';
import 'package:mobile/ui/organization_chooser/widgets/organization_chooser_screen.dart';
import 'package:mobile/ui/registration/widgets/invitation_link_screen.dart';
import 'package:mobile/ui/registration/widgets/invitation_screen.dart';
import 'package:mobile/ui/registration/widgets/sign_up_screen.dart';
import 'package:mobile/ui/settings/widgets/account_screen.dart';
import 'package:mobile/ui/settings/widgets/logins_screen.dart';
import 'package:mobile/ui/settings/widgets/settings_screen.dart';

/// Every address of the app. [session] is asked before each screen, and
/// [refresh] says when it changed.
GoRouter createRouter({
  required Session Function() session,
  Listenable? refresh,
  String? Function()? pendingInvitation,
  String initialLocation = Routes.splash,
}) {
  return GoRouter(
    initialLocation: initialLocation,
    refreshListenable: refresh,
    redirect: (_, state) => redirectFor(
      session(),
      state.uri,
      pendingInvitation: pendingInvitation?.call(),
    ),
    errorBuilder: (_, _) => const NotFoundScreen(home: Routes.chats),
    routes: [
      GoRoute(path: Routes.splash, builder: (_, _) => const SplashScreen()),
      GoRoute(
        path: Routes.signIn,
        builder: (_, _) => const SignInScreen(),
        routes: [
          GoRoute(
            path: 'second-step',
            builder: (_, _) => const SecondStepScreen(),
          ),
          GoRoute(
            path: 'forgot',
            builder: (_, _) => const ForgotPasswordScreen(),
          ),
        ],
      ),
      GoRoute(
        path: Routes.resetPassword,
        builder: (_, state) =>
            NewPasswordScreen(token: state.uri.queryParameters['token']),
      ),
      GoRoute(
        path: Routes.signUp,
        builder: (_, state) =>
            SignUpScreen(inviteToken: state.uri.queryParameters['invite']),
      ),
      GoRoute(
        path: Routes.invite,
        builder: (_, _) => const InvitationLinkScreen(),
        routes: [
          GoRoute(
            path: ':token',
            builder: (_, state) =>
                InvitationScreen(token: state.pathParameters['token']!),
          ),
        ],
      ),
      GoRoute(
        path: Routes.changePassword,
        builder: (_, _) => const TemporaryPasswordScreen(),
      ),
      GoRoute(
        path: Routes.organizations,
        builder: (_, _) => const OrganizationChooserScreen(),
      ),
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => AppLayout(shell: shell),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: Routes.chats,
                builder: (_, _) => const ChatsScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: Routes.contacts,
                builder: (_, _) => const ContactsScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: Routes.calls,
                builder: (_, _) => const CallsScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: Routes.settings,
                builder: (_, _) => const SettingsScreen(),
                routes: [
                  GoRoute(
                    path: 'account',
                    builder: (_, _) => const AccountScreen(),
                  ),
                  GoRoute(
                    path: 'logins',
                    builder: (_, _) => const LoginsScreen(),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    ],
  );
}

/// Made once, and kept while the app runs.
final routerProvider = Provider<GoRouter>((ref) {
  final refresh = ValueNotifier<Session>(const SessionLoading());
  ref.listen(
    sessionProvider,
    (_, next) => refresh.value = next,
    fireImmediately: true,
  );
  final router = createRouter(
    session: () => ref.read(sessionProvider),
    pendingInvitation: () =>
        ref.read(registrationRepositoryProvider).pendingInvitation,
    refresh: refresh,
  );
  ref.onDispose(() {
    router.dispose();
    refresh.dispose();
  });
  return router;
});
