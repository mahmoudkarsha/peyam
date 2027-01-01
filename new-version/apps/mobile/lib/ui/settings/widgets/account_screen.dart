import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/app_localizations.dart';
import 'package:mobile/ui/core/ui/app_form.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/app_text_field.dart';
import 'package:mobile/ui/core/ui/async_view.dart';
import 'package:mobile/ui/core/ui/field_checks.dart';
import 'package:mobile/ui/settings/view_models/account_view_model.dart';

/// The own name and bio; the handle is shown, not changed.
class AccountScreen extends ConsumerStatefulWidget {
  /// Opened from the settings.
  const AccountScreen({super.key});

  @override
  ConsumerState<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends ConsumerState<AccountScreen> {
  String? _name;
  String? _bio;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AppScreen(
      title: l10n.accountTitle,
      body: AsyncView(
        value: ref.watch(accountViewModelProvider),
        onRetry: () => ref.invalidate(accountViewModelProvider),
        builder: (context, account) => AppForm(
          staysOpen: true,
          submitLabel: l10n.saveButton,
          onSubmit: (_) async {
            final messenger = ScaffoldMessenger.of(context);
            await ref
                .read(accountViewModelProvider.notifier)
                .save(_name ?? account.name, _bio ?? account.bio ?? '');
            messenger.showSnackBar(SnackBar(content: Text(l10n.profileSaved)));
          },
          fields: [
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(l10n.emailLabel),
              subtitle: Text(account.email),
            ),
            if (account.handle case final handle?)
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(l10n.handleLabel),
                subtitle: Text('@$handle\n${l10n.handleHint}'),
              ),
            AppTextField(
              name: 'name',
              label: l10n.nameLabel,
              initialValue: account.name,
              onChanged: (value) => _name = value,
              checks: [maxLength(100)],
              autofillHints: const [AutofillHints.name],
            ),
            _BioField(
              initialValue: account.bio,
              onChanged: (value) => _bio = value ?? '',
            ),
          ],
        ),
      ),
    );
  }
}

class _BioField extends StatelessWidget {
  const _BioField({required this.initialValue, required this.onChanged});

  final String? initialValue;
  final ValueChanged<String?> onChanged;

  @override
  Widget build(BuildContext context) => AppTextField(
    name: 'bio',
    label: AppLocalizations.of(context).bioLabel,
    initialValue: initialValue,
    onChanged: onChanged,
    isRequired: false,
    checks: [maxLength(280)],
    lines: 3,
  );
}
