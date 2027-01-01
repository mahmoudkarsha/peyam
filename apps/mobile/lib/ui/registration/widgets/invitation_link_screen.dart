import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/routing/routes.dart';
import 'package:mobile/ui/core/ui/app_form.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/app_text_field.dart';
import 'package:mobile/ui/core/ui/language_button.dart';
import 'package:mobile/ui/registration/view_models/invitation_link_view_model.dart';

/// Pasting the link from an email, for when it didn't open the app by itself.
class InvitationLinkScreen extends ConsumerStatefulWidget {
  /// Opened from the sign-in.
  const InvitationLinkScreen({super.key});

  @override
  ConsumerState<InvitationLinkScreen> createState() =>
      _InvitationLinkScreenState();
}

class _InvitationLinkScreenState extends ConsumerState<InvitationLinkScreen> {
  String? _link;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    ref.watch(invitationLinkViewModelProvider);
    final actions = ref.read(invitationLinkViewModelProvider.notifier);
    return AppScreen(
      title: l10n.haveInviteLink,
      actions: const [LanguageButton()],
      body: AppForm(
        staysOpen: true,
        submitLabel: l10n.continueButton,
        onSubmit: (_) async {
          final route = actions.routeOf(_link!);
          if (route != null) context.go(route);
        },
        fields: [
          AppTextField(
            name: 'link',
            label: l10n.pasteInvite,
            onChanged: (value) => _link = value,
            checks: [
              (value, l10n) => value != null && actions.routeOf(value) == null
                  ? l10n.errorInviteLinkInvalid
                  : null,
            ],
            keyboardType: TextInputType.url,
            isLast: true,
          ),
        ],
        footer: [
          TextButton(
            onPressed: () => context.go(Routes.signIn),
            child: Text(l10n.backToSignIn),
          ),
        ],
      ),
    );
  }
}
