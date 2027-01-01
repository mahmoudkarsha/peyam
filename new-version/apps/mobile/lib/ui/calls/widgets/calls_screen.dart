import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/app_localizations.dart';
import 'package:mobile/ui/calls/view_models/calls_view_model.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/avatar.dart';
import 'package:mobile/ui/core/ui/chat_texts.dart';
import 'package:mobile/ui/core/ui/message_view.dart';

/// What a call that is over was, for its line in the list.
String pastCallText(
  AppLocalizations l10n,
  CallRecord call, {
  required bool isMine,
}) => [
  if (call.missed && isMine)
    call.video ? l10n.callNoAnswerVideo : l10n.callNoAnswerVoice
  else if (call.missed)
    '${l10n.callMissed} · ${call.video ? l10n.callVideo : l10n.callVoice}'
  else ...[
    call.video ? l10n.callVideo : l10n.callVoice,
    formatDuration(call.duration),
  ],
  if (call.recorded) l10n.callRecorded,
].join(' · ');

/// The calls that go on, and those that were.
class CallsScreen extends ConsumerWidget {
  /// A part of the app's bar.
  const CallsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final state = ref.watch(callsViewModelProvider);
    final actions = ref.read(callsViewModelProvider.notifier);
    return AppScreen(
      title: l10n.navCalls,
      body: state.running.isEmpty && state.past.isEmpty
          ? Center(
              child: SingleChildScrollView(
                child: MessageView(
                  icon: Icons.call_outlined,
                  text: l10n.callsEmpty,
                ),
              ),
            )
          : RefreshIndicator(
              onRefresh: actions.refresh,
              child: ListView(
                children: [
                  for (final (:call, :conversation) in state.running)
                    ListTile(
                      leading: Icon(
                        call.video ? Icons.videocam : Icons.call,
                        color: context.statusColors.success,
                      ),
                      title: Text(
                        conversation?.title ??
                            call.conversationName ??
                            call.startedBy.name,
                      ),
                      subtitle: Text(
                        [
                          l10n.callRunning,
                          if (call.recorded) l10n.callRecordedTitle,
                        ].join(' · '),
                      ),
                      trailing: FilledButton(
                        onPressed: () => unawaited(actions.join(call.id)),
                        child: Text(l10n.callJoin),
                      ),
                    ),
                  for (final (:conversation, :message, :isMine) in state.past)
                    _Past(
                      conversation: conversation,
                      message: message,
                      isMine: isMine,
                      onCall:
                          state.canCall(
                            conversation,
                            video: message.call!.video,
                          )
                          ? () => unawaited(
                              actions.call(
                                conversation,
                                video: message.call!.video,
                              ),
                            )
                          : null,
                    ),
                ],
              ),
            ),
    );
  }
}

class _Past extends StatelessWidget {
  const _Past({
    required this.conversation,
    required this.message,
    required this.isMine,
    required this.onCall,
  });

  final Conversation conversation;
  final Message message;
  final bool isMine;
  final VoidCallback? onCall;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final call = message.call!;
    final missed = call.missed && !isMine;
    return ListTile(
      leading: Avatar(
        name: conversation.title,
        pictureId: conversation.picture,
      ),
      title: Text(
        conversation.title,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
      subtitle: Text(
        '${pastCallText(l10n, call, isMine: isMine)} · '
        '${formatMoment(context, message.createdAt)}',
        style: missed ? TextStyle(color: context.colors.error) : null,
      ),
      trailing: onCall == null
          ? null
          : IconButton(
              tooltip: l10n.callStartAgain(conversation.title),
              icon: Icon(call.video ? Icons.videocam : Icons.call),
              onPressed: onCall,
            ),
    );
  }
}
