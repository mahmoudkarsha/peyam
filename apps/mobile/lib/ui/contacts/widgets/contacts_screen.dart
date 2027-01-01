import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/routing/routes.dart';
import 'package:mobile/ui/contacts/view_models/contacts_view_model.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/async_view.dart';
import 'package:mobile/ui/core/ui/avatar.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/core/ui/read_only_scope.dart';

/// The saved people, and adding one by handle. A tap opens the direct
/// conversation.
class ContactsScreen extends ConsumerStatefulWidget {
  /// A part of the app's bar.
  const ContactsScreen({super.key});

  @override
  ConsumerState<ContactsScreen> createState() => _ContactsScreenState();
}

class _ContactsScreenState extends ConsumerState<ContactsScreen> {
  final _handle = TextEditingController();
  String? _problem;
  var _wanted = '';

  /// Those whose name or handle has what was typed.
  List<Person> _shown(List<Person> people) {
    final wanted = _wanted.trim().toLowerCase().replaceFirst(RegExp('^@'), '');
    return [
      for (final person in people)
        if (wanted.isEmpty ||
            person.name.toLowerCase().contains(wanted) ||
            (person.handle?.toLowerCase().contains(wanted) ?? false))
          person,
    ];
  }

  @override
  void dispose() {
    _handle.dispose();
    super.dispose();
  }

  Future<void> _add() async {
    final l10n = AppLocalizations.of(context);
    if (_handle.text.trim().isEmpty) return;
    try {
      final found = await ref
          .read(contactsViewModelProvider.notifier)
          .add(_handle.text);
      if (!mounted) return;
      if (found) _handle.clear();
      setState(() => _problem = found ? null : l10n.handleNotFound);
    } on Exception catch (error) {
      if (mounted) setState(() => _problem = failureText(l10n, error));
    }
  }

  Future<void> _open(Person person) async {
    final l10n = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final isReadOnly = ReadOnlyScope.of(context);
    try {
      final id = await ref
          .read(contactsViewModelProvider.notifier)
          .open(person.userId, onlyExisting: isReadOnly);
      if (id == null) {
        messenger.showSnackBar(SnackBar(content: Text(l10n.readOnlyHint)));
      } else if (mounted) {
        context.go(Routes.conversation(id));
      }
    } on Exception catch (error) {
      messenger.showSnackBar(SnackBar(content: Text(failureText(l10n, error))));
    }
  }

  Future<void> _remove(Person person) async {
    final l10n = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final sure = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog.adaptive(
        title: Text(l10n.removeContactConfirm(person.name)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(l10n.cancelButton),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(l10n.removeButton),
          ),
        ],
      ),
    );
    if (sure != true || !mounted) return;
    try {
      await ref.read(contactsViewModelProvider.notifier).remove(person.userId);
    } on Exception catch (error) {
      messenger.showSnackBar(SnackBar(content: Text(failureText(l10n, error))));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final online = ref.watch(onlineProvider);
    final isReadOnly = ReadOnlyScope.of(context);
    return AppScreen(
      title: l10n.navContacts,
      body: AsyncView(
        value: ref.watch(contactsViewModelProvider),
        onRetry: () => ref.invalidate(contactsViewModelProvider),
        builder: (context, people) => ListView(
          children: [
            Padding(
              padding: const EdgeInsets.all(Space.m),
              child: TextField(
                controller: _handle,
                enabled: !isReadOnly,
                textInputAction: TextInputAction.search,
                onSubmitted: (_) => _add(),
                decoration: InputDecoration(
                  labelText: l10n.addByHandle,
                  helperText: isReadOnly
                      ? l10n.readOnlyHint
                      : l10n.contactsHint,
                  helperMaxLines: 4,
                  errorText: _problem,
                  errorMaxLines: 3,
                  suffixIcon: IconButton(
                    tooltip: l10n.addContact,
                    icon: const Icon(Icons.person_add_alt),
                    onPressed: isReadOnly ? null : _add,
                  ),
                ),
              ),
            ),
            if (people.isNotEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Space.m),
                child: TextField(
                  onChanged: (value) => setState(() => _wanted = value),
                  decoration: InputDecoration(
                    hintText: l10n.searchHint,
                    prefixIcon: const Icon(Icons.search),
                    isDense: true,
                  ),
                ),
              ),
            if (people.isNotEmpty && _shown(people).isEmpty)
              Padding(
                padding: const EdgeInsets.all(Space.xl),
                child: Text(l10n.searchNothing, textAlign: TextAlign.center),
              ),
            if (people.isEmpty)
              Padding(
                padding: const EdgeInsets.all(Space.xl),
                child: Text(l10n.contactsEmpty, textAlign: TextAlign.center),
              ),
            for (final person in _shown(people))
              ListTile(
                leading: Avatar(
                  name: person.name,
                  pictureId: person.pictureFileId,
                  isOnline: online.contains(person.userId),
                ),
                title: Text(person.name),
                subtitle: Text(
                  [
                    if (person.handle != null) '@${person.handle}',
                    if (online.contains(person.userId)) l10n.online,
                  ].join(' · '),
                ),
                trailing: IconButton(
                  tooltip: l10n.removeContact(person.name),
                  icon: const Icon(Icons.close),
                  onPressed: () => _remove(person),
                ),
                onTap: () => _open(person),
              ),
          ],
        ),
      ),
    );
  }
}
