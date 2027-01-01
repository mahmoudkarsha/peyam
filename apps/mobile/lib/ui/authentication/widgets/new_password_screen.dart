import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/routing/routes.dart';
import 'package:mobile/ui/authentication/view_models/new_password_view_model.dart';
import 'package:mobile/ui/core/ui/app_form.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/message_view.dart';
import 'package:mobile/ui/core/ui/password_fields.dart';

/// Sets the password with the token of an emailed link.
class NewPasswordScreen extends ConsumerStatefulWidget {
  /// [token] is from the link; without one the link is wrong.
  const NewPasswordScreen({required this.token, super.key});

  /// The secret of the link.
  final String? token;

  @override
  ConsumerState<NewPasswordScreen> createState() => _NewPasswordScreenState();
}

class _NewPasswordScreenState extends ConsumerState<NewPasswordScreen> {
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
    final saved = ref.watch(newPasswordViewModelProvider);
    final token = widget.token;
    return AppScreen(
      title: l10n.newPasswordTitle,
      body: token == null || token.isEmpty
          ? _message(Icons.link_off, l10n.linkInvalid)
          : saved
          ? _message(Icons.check_circle_outline, l10n.passwordSet)
          : AppForm(
              submitLabel: l10n.savePassword,
              onSubmit: (_) => ref
                  .read(newPasswordViewModelProvider.notifier)
                  .save(token, _password!),
              fields: [
                NewPasswordFields(onChanged: (value) => _password = value),
              ],
            ),
    );
  }
}
