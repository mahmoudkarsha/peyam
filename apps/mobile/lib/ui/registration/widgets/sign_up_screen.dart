import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/routing/routes.dart';
import 'package:mobile/ui/core/ui/app_form.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/app_text_field.dart';
import 'package:mobile/ui/core/ui/async_view.dart';
import 'package:mobile/ui/core/ui/field_checks.dart';
import 'package:mobile/ui/core/ui/language_button.dart';
import 'package:mobile/ui/core/ui/message_view.dart';
import 'package:mobile/ui/core/ui/password_fields.dart';
import 'package:mobile/ui/registration/view_models/sign_up_view_model.dart';

/// Creating an account.
class SignUpScreen extends ConsumerStatefulWidget {
  /// [inviteToken] is from the link of an account invitation.
  const SignUpScreen({this.inviteToken, super.key});

  /// The secret of the link, or null.
  final String? inviteToken;

  @override
  ConsumerState<SignUpScreen> createState() => _SignUpScreenState();
}

class _SignUpScreenState extends ConsumerState<SignUpScreen> {
  String? _name;
  String? _email;
  String? _password;

  Widget _message(IconData icon, String text) => Center(
    child: SingleChildScrollView(
      child: MessageView(
        icon: icon,
        text: text,
        action: FilledButton(
          onPressed: () => context.go(Routes.signIn),
          child: Text(AppLocalizations.of(context).backToSignIn),
        ),
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final provider = signUpViewModelProvider(widget.inviteToken);
    return AppScreen(
      title: l10n.signUpTitle,
      actions: const [LanguageButton()],
      body: AsyncView(
        value: ref.watch(provider),
        onRetry: () => ref.invalidate(provider),
        builder: (context, state) {
          final invited = state.offer.invitedEmail;
          if (state.isDone) {
            return _message(
              Icons.mark_email_read_outlined,
              l10n.signUpCheckEmail,
            );
          }
          if (!state.offer.isOpen && invited == null) {
            return _message(Icons.lock_outline, l10n.signUpClosed);
          }
          return AppForm(
            submitLabel: l10n.signUpButton,
            onSubmit: (_) => ref
                .read(provider.notifier)
                .signUp(_name!, invited ?? _email!, _password!),
            fields: [
              AppTextField(
                name: 'name',
                label: l10n.yourName,
                onChanged: (value) => _name = value,
                checks: [maxLength(100)],
                autofillHints: const [AutofillHints.name],
              ),
              if (invited != null)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(l10n.emailLabel),
                  subtitle: Text(invited),
                )
              else
                AppTextField(
                  name: 'email',
                  label: l10n.emailLabel,
                  onChanged: (value) => _email = value,
                  checks: const [emailFormat],
                  keyboardType: TextInputType.emailAddress,
                  autofillHints: const [AutofillHints.email],
                ),
              NewPasswordFields(onChanged: (value) => _password = value),
            ],
            footer: [
              TextButton(
                onPressed: () => context.go(Routes.signIn),
                child: Text(l10n.backToSignIn),
              ),
            ],
          );
        },
      ),
    );
  }
}
