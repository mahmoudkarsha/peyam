import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/shared/files/attachment_source.dart';
import 'package:mobile/ui/core/ui/avatar.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/core/ui/app_form.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/app_text_field.dart';
import 'package:mobile/ui/core/ui/async_view.dart';
import 'package:mobile/ui/core/ui/field_checks.dart';
import 'package:mobile/ui/settings/view_models/account_view_model.dart';
import 'package:mobile/ui/core/ui/read_only_scope.dart';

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
            _Picture(name: account.name, pictureId: account.pictureFileId),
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

class _Picture extends ConsumerWidget {
  const _Picture({required this.name, required this.pictureId});

  final String name;
  final String? pictureId;

  Future<void> _change(BuildContext context, WidgetRef ref) async {
    final l10n = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final actions = ref.read(accountViewModelProvider.notifier);
    // A new picture is an upload, which ends with the plan.
    final isReadOnly = ReadOnlyScope.of(context);
    final choice = await showModalBottomSheet<String>(
      context: context,
      useRootNavigator: true,
      builder: (context) => SafeArea(
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (final (value, icon, label) in [
                if (!isReadOnly) ...[
                  ('camera', Icons.photo_camera_outlined, l10n.fromCamera),
                  ('gallery', Icons.photo_outlined, l10n.fromGallery),
                ],
                if (pictureId != null)
                  ('remove', Icons.delete_outline, l10n.removePicture),
              ])
                ListTile(
                  leading: Icon(icon),
                  title: Text(label),
                  onTap: () => Navigator.pop(context, value),
                ),
            ],
          ),
        ),
      ),
    );
    if (choice == null) return;
    try {
      switch (choice) {
        case 'remove':
          await actions.removePicture();
        case 'camera':
          await actions.changePicture(AttachmentSource.camera);
        default:
          await actions.changePicture(AttachmentSource.gallery);
      }
    } on PermissionRefused {
      messenger.showSnackBar(SnackBar(content: Text(l10n.permissionRefused)));
    } on Exception catch (error) {
      messenger.showSnackBar(SnackBar(content: Text(failureText(l10n, error))));
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => Column(
    children: [
      Avatar(name: name, pictureId: pictureId, radius: 44),
      // Without a picture there is nothing to remove, and a new one can't be
      // added while read-only.
      if (ReadOnlyScope.of(context) && pictureId == null)
        Text(
          AppLocalizations.of(context).readOnlyHint,
          textAlign: TextAlign.center,
        )
      else
        TextButton(
          onPressed: () => _change(context, ref),
          child: Text(AppLocalizations.of(context).changePicture),
        ),
    ],
  );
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
