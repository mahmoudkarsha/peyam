import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/routing/routes.dart';
import 'package:mobile/ui/conversations/view_models/new_group_view_model.dart';
import 'package:mobile/ui/conversations/widgets/people_picker.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/async_view.dart';
import 'package:mobile/ui/core/ui/error_box.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';

/// Makes a group or a channel.
class NewGroupScreen extends ConsumerStatefulWidget {
  /// [type] is a group or a channel.
  const NewGroupScreen({required this.type, super.key});

  /// What is made.
  final ConversationType type;

  @override
  ConsumerState<NewGroupScreen> createState() => _NewGroupScreenState();
}

class _NewGroupScreenState extends ConsumerState<NewGroupScreen> {
  final _name = TextEditingController();
  String? _problem;
  bool _busy = false;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _create() async {
    final l10n = AppLocalizations.of(context);
    final name = _name.text.trim();
    if (name.isEmpty) {
      setState(() => _problem = l10n.fieldErrorRequired);
      return;
    }
    setState(() {
      _busy = true;
      _problem = null;
    });
    try {
      final id = await ref
          .read(peopleViewModelProvider.notifier)
          .create(widget.type, name);
      if (mounted) context.go(Routes.conversation(id));
    } on Exception catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _problem = failureText(l10n, error);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final isChannel = widget.type == ConversationType.channel;
    return AppScreen(
      title: isChannel ? l10n.newChannel : l10n.newGroup,
      body: AsyncView(
        value: ref.watch(peopleViewModelProvider),
        onRetry: () => ref.invalidate(peopleViewModelProvider),
        builder: (context, state) => ListView(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Space.m, Space.m, Space.m, 0),
              child: TextField(
                controller: _name,
                maxLength: 80,
                decoration: InputDecoration(
                  labelText: l10n.groupName,
                  helperText: isChannel ? l10n.channelHint : l10n.groupHint,
                ),
              ),
            ),
            PeoplePicker(state: state),
            if (_problem case final problem?)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Space.m),
                child: ErrorBox(problem),
              ),
            Padding(
              padding: const EdgeInsets.all(Space.m),
              child: FilledButton(
                onPressed: _busy ? null : _create,
                child: Text(l10n.createButton),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
