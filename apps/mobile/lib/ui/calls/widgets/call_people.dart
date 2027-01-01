import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/calls/view_models/call_view_model.dart';
import 'package:mobile/ui/calls/widgets/call_picture.dart';
import 'package:mobile/ui/core/ui/avatar.dart';

Future<bool> _sure(BuildContext context, String question, String yes) async {
  final l10n = AppLocalizations.of(context);
  final answer = await showDialog<bool>(
    context: context,
    useRootNavigator: false,
    builder: (context) => AlertDialog.adaptive(
      title: Text(question),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context, false),
          child: Text(l10n.cancelButton),
        ),
        TextButton(
          onPressed: () => Navigator.pop(context, true),
          child: Text(yes),
        ),
      ],
    ),
  );
  return answer ?? false;
}

/// Who is in a group call, and for who may, what can be done with them.
class CallPeople extends ConsumerWidget {
  /// The content of a sheet.
  const CallPeople({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final state = ref.watch(callViewModelProvider);
    final actions = ref.read(callViewModelProvider.notifier);
    return SafeArea(
      child: ListView(
        shrinkWrap: true,
        children: [
          for (final m in state.session?.members ?? const <CallMember>[])
            ListTile(
              key: ValueKey(m.person.userId),
              leading: Avatar(
                name: m.person.name,
                pictureId: m.person.pictureFileId,
              ),
              title: Text(memberName(l10n, m)),
              subtitle: Text(
                [
                  if (m.isMicrophoneOn) l10n.callMicOn else l10n.callMicOff,
                  if (m.isSharing) l10n.callSharesScreen(memberName(l10n, m)),
                ].join(' · '),
              ),
              trailing: !state.canModerate || m.isSelf
                  ? null
                  : _menu(context, actions, m),
            ),
          if (state.canModerate)
            ListTile(
              leading: const Icon(Icons.call_end),
              title: Text(l10n.callEndForAll),
              onTap: () async {
                final navigator = Navigator.of(context);
                if (!await _sure(
                  context,
                  l10n.callEndForAllConfirm,
                  l10n.callEndForAll,
                )) {
                  return;
                }
                navigator.pop();
                unawaited(actions.endForAll());
              },
            ),
        ],
      ),
    );
  }

  Widget _menu(BuildContext context, CallViewModel actions, CallMember m) {
    final l10n = AppLocalizations.of(context);
    final name = m.person.name;
    final userId = m.person.userId;
    return PopupMenuButton<String>(
      tooltip: l10n.callPersonActions(name),
      useRootNavigator: false,
      onSelected: (choice) async {
        switch (choice) {
          case 'mute':
            await actions.mute(userId, CallSource.microphone);
          case 'camera':
            await actions.mute(userId, CallSource.camera);
          case 'screen':
            await actions.mute(userId, CallSource.screen);
          case 'remove':
            if (await _sure(
              context,
              l10n.callRemoveConfirm(name),
              l10n.removeButton,
            )) {
              await actions.remove(userId);
            }
        }
      },
      itemBuilder: (context) => [
        if (m.isMicrophoneOn)
          PopupMenuItem(value: 'mute', child: Text(l10n.callMutePerson(name))),
        if (m.camera != null)
          PopupMenuItem(
            value: 'camera',
            child: Text(l10n.callStopCamera(name)),
          ),
        if (m.isSharing)
          PopupMenuItem(
            value: 'screen',
            child: Text(l10n.callStopScreen(name)),
          ),
        PopupMenuItem(
          value: 'remove',
          child: Text(l10n.callRemovePerson(name)),
        ),
      ],
    );
  }
}
