import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/conversations/view_models/new_group_view_model.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/avatar.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';

/// A field to add by handle, and the people to tick. A part of a scrolling
/// list.
class PeoplePicker extends ConsumerStatefulWidget {
  /// Without the people whose IDs are in [hidden].
  const PeoplePicker({required this.state, this.hidden = const {}, super.key});

  /// Who can be chosen.
  final PeopleState state;

  /// Who isn't offered, because they are in already.
  final Set<String> hidden;

  @override
  ConsumerState<PeoplePicker> createState() => _PeoplePickerState();
}

class _PeoplePickerState extends ConsumerState<PeoplePicker> {
  final _handle = TextEditingController();
  String? _problem;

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
          .read(peopleViewModelProvider.notifier)
          .addByHandle(_handle.text);
      if (!mounted) return;
      if (found) _handle.clear();
      setState(() => _problem = found ? null : l10n.handleNotFound);
    } on Exception catch (error) {
      if (mounted) setState(() => _problem = failureText(l10n, error));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final people = <Person>[
      for (final person in widget.state.people)
        if (!widget.hidden.contains(person.userId)) person,
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.all(Space.m),
          child: TextField(
            controller: _handle,
            textInputAction: TextInputAction.search,
            onSubmitted: (_) => _add(),
            decoration: InputDecoration(
              labelText: l10n.addByHandle,
              errorText: _problem,
              errorMaxLines: 3,
              suffixIcon: IconButton(
                tooltip: l10n.addButton,
                icon: const Icon(Icons.person_add_alt),
                onPressed: _add,
              ),
            ),
          ),
        ),
        if (widget.state.chosen.isNotEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Space.m),
            child: Semantics(
              liveRegion: true,
              child: Text(
                l10n.peopleSelected(widget.state.chosen.length),
                style: context.texts.bodySmall,
              ),
            ),
          ),
        for (final person in people)
          CheckboxListTile(
            value: widget.state.chosen.contains(person.userId),
            onChanged: (_) => ref
                .read(peopleViewModelProvider.notifier)
                .toggle(person.userId),
            secondary: Avatar(
              name: person.name,
              pictureId: person.pictureFileId,
            ),
            title: Text(person.name),
            subtitle: person.handle == null ? null : Text('@${person.handle}'),
          ),
        if (people.isEmpty)
          Padding(
            padding: const EdgeInsets.all(Space.m),
            child: Text(l10n.contactsEmpty, textAlign: TextAlign.center),
          ),
      ],
    );
  }
}
