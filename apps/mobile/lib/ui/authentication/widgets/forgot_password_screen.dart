import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/routing/routes.dart';
import 'package:mobile/ui/authentication/view_models/forgot_password_view_model.dart';
import 'package:mobile/ui/core/ui/app_form.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/app_text_field.dart';
import 'package:mobile/ui/core/ui/field_checks.dart';
import 'package:mobile/ui/core/ui/message_view.dart';

/// Asks for the email with the link to a new password.
class ForgotPasswordScreen extends ConsumerStatefulWidget {
  /// Opened from the sign-in.
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() =>
      _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  String? _email;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final sent = ref.watch(forgotPasswordViewModelProvider);
    return AppScreen(
      title: l10n.forgotTitle,
      body: sent
          ? Center(
              child: SingleChildScrollView(
                child: MessageView(
                  icon: Icons.mark_email_read_outlined,
                  text: l10n.forgotSent,
                  action: FilledButton(
                    onPressed: () => context.go(Routes.signIn),
                    child: Text(l10n.backToSignIn),
                  ),
                ),
              ),
            )
          : AppForm(
              submitLabel: l10n.forgotButton,
              onSubmit: (_) => ref
                  .read(forgotPasswordViewModelProvider.notifier)
                  .send(_email!),
              fields: [
                Text(l10n.forgotIntro),
                AppTextField(
                  name: 'email',
                  label: l10n.emailLabel,
                  onChanged: (value) => _email = value,
                  checks: const [emailFormat],
                  keyboardType: TextInputType.emailAddress,
                  autofillHints: const [AutofillHints.email],
                  isLast: true,
                ),
              ],
            ),
    );
  }
}
