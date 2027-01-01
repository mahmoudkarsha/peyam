import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/registration.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/routing/routes.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/app_form.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/app_text_field.dart';
import 'package:mobile/ui/core/ui/async_view.dart';
import 'package:mobile/ui/core/ui/error_box.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/core/ui/field_checks.dart';
import 'package:mobile/ui/core/ui/language_button.dart';
import 'package:mobile/ui/core/ui/password_fields.dart';
import 'package:mobile/ui/registration/view_models/invitation_view_model.dart';

/// One invitation into an organization: join with a new account, or with the
/// own one.
class InvitationScreen extends ConsumerStatefulWidget {
  /// [token] is from the link.
  const InvitationScreen({required this.token, super.key});

  /// The secret of the link.
  final String token;

  @override
  ConsumerState<InvitationScreen> createState() => _InvitationScreenState();
}

class _InvitationScreenState extends ConsumerState<InvitationScreen> {
  String? _name;
  String? _password;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final provider = invitationViewModelProvider(widget.token);
    return AppScreen(
      title: l10n.inviteTitle,
      actions: [
        const LanguageButton(),
        // Also the way out when the invitation can't be loaded. Who is signed
        // out lands on the sign-in.
        IconButton(
          icon: const Icon(Icons.close),
          tooltip: l10n.closeButton,
          onPressed: () {
            ref.read(provider.notifier).dismiss();
            context.go(Routes.chats);
          },
        ),
      ],
      body: AsyncView(
        value: ref.watch(provider),
        onRetry: () => ref.invalidate(provider),
        builder: (context, invitation) => Consumer(
          builder: (context, ref, _) => _invitation(context, ref, invitation),
        ),
      ),
    );
  }

  Widget _invitation(
    BuildContext context,
    WidgetRef ref,
    Invitation invitation,
  ) {
    final l10n = AppLocalizations.of(context);
    final actions = ref.read(
      invitationViewModelProvider(widget.token).notifier,
    );
    final role = switch (invitation.role) {
      OrganizationRole.owner => l10n.roleOwner,
      OrganizationRole.admin => l10n.roleAdmin,
      OrganizationRole.member => l10n.roleMember,
    };
    final head = [
      Text(
        l10n.inviteJoin(invitation.organizationName),
        style: context.texts.headlineSmall,
      ),
      Text(l10n.inviteFor(invitation.email, role)),
    ];
    final signedInAs = ref.watch(signedInEmailProvider);

    if (!invitation.isOpen) {
      return Padding(
        padding: const EdgeInsets.all(Space.m),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: Space.m,
          children: [
            ...head,
            ErrorBox(codeText(l10n, 'ORGANIZATION_INVITATION_NOT_PENDING')),
          ],
        ),
      );
    }

    if (signedInAs != null) {
      final isInvited =
          signedInAs.toLowerCase() == invitation.email.toLowerCase();
      return _Choice(
        head: head,
        explanation: isInvited ? null : l10n.inviteWrongAccount(signedInAs),
        label: isInvited ? l10n.inviteAccept : l10n.signOut,
        onPressed: () async {
          if (!isInvited) return actions.signOut();
          await actions.accept();
          if (context.mounted) context.go(Routes.chats);
        },
        secondLabel: l10n.cancelButton,
        onSecond: () {
          actions.dismiss();
          context.go(Routes.chats);
        },
      );
    }
    if (invitation.hasAccount) {
      return _Choice(
        head: head,
        explanation: l10n.inviteSignIn,
        label: l10n.signInButton,
        onPressed: () async {
          actions.signInFirst();
          context.go(Routes.signIn);
        },
        secondLabel: l10n.cancelButton,
        onSecond: () {
          actions.dismiss();
          context.go(Routes.signIn);
        },
      );
    }
    return AppForm(
      submitLabel: l10n.inviteCreate,
      onSubmit: (_) => actions.register(_name!, _password!),
      fields: [
        ...head,
        AppTextField(
          name: 'name',
          label: l10n.yourName,
          onChanged: (value) => _name = value,
          checks: [maxLength(100)],
          autofillHints: const [AutofillHints.name],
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
  }
}

/// An invitation for somebody who has an account: one button, and a way out.
class _Choice extends StatefulWidget {
  const _Choice({
    required this.head,
    required this.label,
    required this.onPressed,
    required this.secondLabel,
    required this.onSecond,
    this.explanation,
  });

  final List<Widget> head;
  final String? explanation;
  final String label;
  final Future<void> Function() onPressed;
  final String secondLabel;
  final VoidCallback onSecond;

  @override
  State<_Choice> createState() => _ChoiceState();
}

class _ChoiceState extends State<_Choice> {
  var _isBusy = false;
  String? _error;

  Future<void> _press() async {
    final l10n = AppLocalizations.of(context);
    setState(() {
      _isBusy = true;
      _error = null;
    });
    String? error;
    try {
      await widget.onPressed();
    } on Exception catch (failure) {
      error = failureText(l10n, failure);
    }
    if (!mounted) return;
    setState(() {
      _isBusy = false;
      _error = error;
    });
  }

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    padding: const EdgeInsets.all(Space.m),
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: Sizes.formWidth),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: Space.m,
        children: [
          ...widget.head,
          if (widget.explanation case final explanation?) Text(explanation),
          if (_error case final error?) ErrorBox(error),
          FilledButton(
            onPressed: _isBusy ? null : _press,
            child: Text(widget.label),
          ),
          TextButton(
            onPressed: widget.onSecond,
            child: Text(widget.secondLabel),
          ),
        ],
      ),
    ),
  );
}
