import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/calls/view_models/calls_view_model.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';

/// The two buttons to call, in the bar of a conversation.
class CallButtons extends ConsumerWidget {
  /// Of this conversation.
  const CallButtons({required this.conversation, super.key});

  /// Whom to call.
  final Conversation conversation;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final state = ref.watch(callsViewModelProvider);
    final actions = ref.read(callsViewModelProvider.notifier);
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final (video, icon, label) in [
          (false, Icons.call_outlined, l10n.callVoice),
          (true, Icons.videocam_outlined, l10n.callVideo),
        ])
          if (state.offersCall(conversation, video: video))
            IconButton(
              tooltip: state.isReadOnly
                  ? '$label. ${l10n.readOnlyHint}'
                  : label,
              icon: Icon(icon),
              onPressed: state.isReadOnly
                  ? null
                  : () => unawaited(actions.call(conversation, video: video)),
            ),
      ],
    );
  }
}

/// Says that a call goes on in this conversation, with the way in.
class CallBanner extends ConsumerWidget {
  /// Of this conversation.
  const CallBanner({required this.conversation, super.key});

  /// Where.
  final Conversation conversation;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final call = ref
        .watch(callsViewModelProvider)
        .running
        .where((r) => r.call.conversationId == conversation.id)
        .firstOrNull
        ?.call;
    if (call == null) return const SizedBox.shrink();
    return Material(
      color: context.colors.secondaryContainer,
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(
          Space.m,
          Space.xs,
          Space.s,
          Space.xs,
        ),
        child: Row(
          spacing: Space.s,
          children: [
            Icon(call.video ? Icons.videocam : Icons.call),
            Expanded(
              child: Text(
                [
                  l10n.callRunning,
                  l10n.callPeopleCount(call.participants.length),
                  // Said before the way in.
                  if (call.recorded) l10n.callRecordedTitle,
                ].join(' · '),
                style: context.texts.bodyMedium?.copyWith(
                  color: context.colors.onSecondaryContainer,
                ),
              ),
            ),
            FilledButton(
              onPressed: () => unawaited(
                ref.read(callsViewModelProvider.notifier).join(call.id),
              ),
              child: Text(l10n.callJoin),
            ),
          ],
        ),
      ),
    );
  }
}
