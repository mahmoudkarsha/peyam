import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/app_localizations.dart';
import 'package:mobile/ui/calls/view_models/call_history_view_model.dart';
import 'package:mobile/ui/calls/view_models/calls_view_model.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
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
    final history = ref.watch(callHistoryViewModelProvider);
    final historyActions = ref.read(callHistoryViewModelProvider.notifier);
    return AppScreen(
      title: l10n.navCalls,
      body: RefreshIndicator(
        onRefresh: () async {
          await actions.refresh();
          await historyActions.reload();
        },
        // The filter, the calls that go on, those that were, and the end.
        child: ListView.builder(
          physics: const AlwaysScrollableScrollPhysics(),
          itemCount: state.running.length + history.items.length + 2,
          itemBuilder: (context, index) {
            if (index == 0) {
              return _Filter(
                missedOnly: history.missedOnly,
                onChanged: (value) =>
                    unawaited(historyActions.filter(missedOnly: value)),
              );
            }
            var at = index - 1;
            if (at < state.running.length) {
              final (:call, :conversation) = state.running[at];
              return ListTile(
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
              );
            }
            at -= state.running.length;
            if (at >= history.items.length) {
              return _End(state: history, actions: historyActions);
            }
            final past = history.items[at];
            final video = past.record.video;
            final conversation = state.conversations[past.conversationId];
            return _Past(
              past: past,
              isMine: past.startedBy.userId == state.userId,
              pictureId:
                  past.otherMember?.pictureFileId ?? conversation?.picture,
              offers:
                  conversation != null &&
                  state.offersCall(conversation, video: video),
              onCall:
                  conversation != null &&
                      state.canCall(conversation, video: video)
                  ? () => unawaited(actions.call(conversation, video: video))
                  : null,
            );
          },
        ),
      ),
    );
  }
}

class _Filter extends StatelessWidget {
  const _Filter({required this.missedOnly, required this.onChanged});

  final bool missedOnly;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: Space.m),
      child: Wrap(
        spacing: Space.s,
        children: [
          for (final (value, label) in [
            (false, l10n.callsAll),
            (true, l10n.callsMissed),
          ])
            ChoiceChip(
              label: Text(label),
              selected: missedOnly == value,
              materialTapTargetSize: MaterialTapTargetSize.padded,
              onSelected: (_) => onChanged(value),
            ),
        ],
      ),
    );
  }
}

/// What stands below the last call: loading, the way to more, or that there is
/// nothing.
class _End extends StatelessWidget {
  const _End({required this.state, required this.actions});

  final CallHistoryState state;
  final CallHistoryViewModel actions;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    if (state.failed) {
      return state.items.isEmpty
          ? MessageView.loadFailed(
              context,
              onRetry: () => unawaited(actions.reload()),
            )
          : Center(
              child: TextButton(
                onPressed: () => unawaited(actions.reload()),
                child: Text(l10n.screenTryAgain),
              ),
            );
    }
    if (state.isLoading) {
      return state.items.isEmpty
          ? const LoadingView()
          : const SizedBox.shrink();
    }
    if (state.nextCursor != null) {
      // The end of the list is on the screen: the next page comes by itself.
      WidgetsBinding.instance.addPostFrameCallback(
        (_) => unawaited(actions.loadMore()),
      );
      return const LoadingView();
    }
    if (state.items.isNotEmpty) return const SizedBox.shrink();
    return MessageView(
      icon: Icons.call_outlined,
      text: state.missedOnly ? l10n.callsNoneMissed : l10n.callsEmpty,
    );
  }
}

class _Past extends StatelessWidget {
  const _Past({
    required this.past,
    required this.isMine,
    required this.pictureId,
    required this.offers,
    required this.onCall,
  });

  final PastCall past;
  final bool isMine;
  final String? pictureId;

  /// Whether the button to call again stands there; without [onCall] it is off.
  final bool offers;
  final VoidCallback? onCall;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final call = past.record;
    final missed = call.missed && !isMine;
    final title = past.title.isEmpty ? l10n.unknownPerson : past.title;
    return ListTile(
      leading: Avatar(name: title, pictureId: pictureId),
      title: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis),
      subtitle: Text(
        '${pastCallText(l10n, call, isMine: isMine)} · '
        '${formatMoment(context, past.endedAt)}',
        style: missed
            ? context.texts.bodyMedium?.copyWith(color: context.colors.error)
            : null,
      ),
      trailing: !offers
          ? null
          : IconButton(
              tooltip: onCall == null
                  ? l10n.readOnlyHint
                  : l10n.callStartAgain(title),
              icon: Icon(call.video ? Icons.videocam : Icons.call),
              onPressed: onCall,
            ),
    );
  }
}
