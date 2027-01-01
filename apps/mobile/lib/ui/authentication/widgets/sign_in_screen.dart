import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/routing/routes.dart';
import 'package:mobile/shared/config/env.dart';
import 'package:mobile/ui/authentication/view_models/sign_in_view_model.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/app_form.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/app_text_field.dart';
import 'package:mobile/ui/core/ui/error_box.dart';
import 'package:mobile/ui/core/ui/field_checks.dart';
import 'package:mobile/ui/core/ui/language_button.dart';
import 'package:mobile/ui/core/ui/session_texts.dart';

/// Email and password.
class SignInScreen extends ConsumerStatefulWidget {
  /// Where everybody without a login lands.
  const SignInScreen({super.key});

  @override
  ConsumerState<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends ConsumerState<SignInScreen> {
  String? _email;
  String? _password;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final ended = ref.watch(signInViewModelProvider);
    return AppScreen(
      title: l10n.signInTitle,
      actions: const [LanguageButton()],
      body: AppForm(
        submitLabel: l10n.signInButton,
        onSubmit: (_) => ref
            .read(signInViewModelProvider.notifier)
            .signIn(_email!, _password!),
        fields: [
          Text(
            l10n.welcomeTo(ref.watch(envProvider).platformName),
            style: context.texts.headlineSmall,
          ),
          if (ended)
            ErrorBox(
              signedOutText(l10n, ref.watch(signOutReasonProvider)) ??
                  l10n.sessionEnded,
            ),
          AppTextField(
            name: 'email',
            label: l10n.emailLabel,
            onChanged: (value) => _email = value,
            checks: const [emailFormat],
            keyboardType: TextInputType.emailAddress,
            autofillHints: const [AutofillHints.email],
          ),
          AppTextField(
            name: 'password',
            label: l10n.passwordLabel,
            onChanged: (value) => _password = value,
            isSecret: true,
            autofillHints: const [AutofillHints.password],
            isLast: true,
          ),
        ],
        footer: [
          TextButton(
            onPressed: () => context.go(Routes.forgotPassword),
            child: Text(l10n.forgotPassword),
          ),
          TextButton(
            onPressed: () => context.go(Routes.signUp),
            child: Text(l10n.signUpLink, textAlign: TextAlign.center),
          ),
          TextButton(
            onPressed: () => context.go(Routes.invite),
            child: Text(l10n.haveInviteLink, textAlign: TextAlign.center),
          ),
        ],
      ),
    );
  }
}
