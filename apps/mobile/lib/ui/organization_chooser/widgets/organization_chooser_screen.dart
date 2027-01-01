import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/routing/routes.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/error_box.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/core/ui/message_view.dart';
import 'package:mobile/ui/core/ui/session_texts.dart';
import 'package:mobile/ui/organization_chooser/view_models/organization_chooser_view_model.dart';

/// Only people in two or more organizations ever see the list; somebody in none
/// reads that here.
class OrganizationChooserScreen extends ConsumerStatefulWidget {
  /// After the sign-in, or from the settings.
  const OrganizationChooserScreen({super.key});

  @override
  ConsumerState<OrganizationChooserScreen> createState() =>
      _OrganizationChooserScreenState();
}

class _OrganizationChooserScreenState
    extends ConsumerState<OrganizationChooserScreen> {
  String? _error;
  var _isBusy = false;

  Future<void> _choose(String id) async {
    final l10n = AppLocalizations.of(context);
    setState(() {
      _isBusy = true;
      _error = null;
    });
    try {
      await ref.read(organizationChooserViewModelProvider.notifier).choose(id);
      if (mounted) context.go(Routes.chats);
    } on Exception catch (failure) {
      if (mounted) setState(() => _error = failureText(l10n, failure));
    } finally {
      if (mounted) setState(() => _isBusy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final me = ref.watch(organizationChooserViewModelProvider);
    final actions = ref.read(organizationChooserViewModelProvider.notifier);
    final organizations = me?.organizations ?? const <Organization>[];
    final ended = ref.watch(membershipEndedProvider)
        ? signedOutText(l10n, 'MEMBERSHIP_ENDED')
        : null;
    return AppScreen(
      title: l10n.noOrganizationTitle,
      body: organizations.isEmpty
          ? Center(
              child: SingleChildScrollView(
                child: MessageView(
                  icon: Icons.apartment,
                  text: ended == null
                      ? l10n.noOrganization
                      : '$ended ${l10n.noOrganization}',
                  action: Column(
                    children: [
                      FilledButton(
                        onPressed: actions.refresh,
                        child: Text(l10n.noOrganizationRetry),
                      ),
                      TextButton(
                        onPressed: actions.signOut,
                        child: Text(l10n.signOut),
                      ),
                    ],
                  ),
                ),
              ),
            )
          : ListView(
              padding: const EdgeInsets.all(Space.m),
              children: [
                if (ended != null) ErrorBox(ended),
                Padding(
                  padding: const EdgeInsets.only(bottom: Space.m),
                  child: Text(l10n.chooseOrganization),
                ),
                if (_error case final error?) ErrorBox(error),
                for (final organization in organizations)
                  Card(
                    child: ListTile(
                      enabled: !_isBusy,
                      selected: organization.id == me?.activeOrganizationId,
                      title: Text(organization.name),
                      subtitle: Text(switch (organization.role) {
                        OrganizationRole.owner => l10n.roleOwner,
                        OrganizationRole.admin => l10n.roleAdmin,
                        OrganizationRole.member => l10n.roleMember,
                      }),
                      onTap: () => _choose(organization.id),
                    ),
                  ),
                TextButton(
                  onPressed: actions.signOut,
                  child: Text(l10n.signOut),
                ),
              ],
            ),
    );
  }
}
