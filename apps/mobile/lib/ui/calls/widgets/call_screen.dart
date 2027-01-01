import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/calls/view_models/call_view_model.dart';
import 'package:mobile/ui/calls/widgets/call_controls.dart';
import 'package:mobile/ui/calls/widgets/call_people.dart';
import 'package:mobile/ui/calls/widgets/call_picture.dart';
import 'package:mobile/ui/calls/widgets/call_texts.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/avatar.dart';
import 'package:mobile/ui/core/ui/chat_texts.dart';

/// The whole screen of the own call: ringing, the word about recording, and the
/// call itself. That a call is recorded stands on every one of them.
class CallScreen extends ConsumerWidget {
  /// Shown above the app while there is a call.
  const CallScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(callViewModelProvider);
    final call = state.session;
    if (call == null) return const SizedBox.shrink();
    final actions = ref.read(callViewModelProvider.notifier);
    return Scaffold(
      body: SafeArea(
        child: switch (call.phase) {
          CallPhase.ringingIn => _Incoming(call: call, actions: actions),
          CallPhase.notice => _Notice(actions: actions),
          _ => _Running(call: call, state: state, actions: actions),
        },
      ),
    );
  }
}

/// A column in the middle that scrolls when the text is large.
class _Centred extends StatelessWidget {
  const _Centred({required this.children, required this.buttons});

  final List<Widget> children;
  final List<Widget> buttons;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) => SingleChildScrollView(
      padding: const EdgeInsets.all(Space.l),
      child: ConstrainedBox(
        constraints: BoxConstraints(
          minHeight: box.maxHeight - 2 * Space.l,
          minWidth: double.infinity,
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          spacing: Space.l,
          children: [
            Column(spacing: Space.m, children: children),
            Wrap(
              alignment: WrapAlignment.spaceEvenly,
              spacing: Space.xl,
              runSpacing: Space.m,
              children: buttons,
            ),
          ],
        ),
      ),
    ),
  );
}

class _Incoming extends StatelessWidget {
  const _Incoming({required this.call, required this.actions});

  final CallSession call;
  final CallViewModel actions;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return _Centred(
      buttons: [
        CallButton(
          icon: Icons.call_end,
          label: l10n.callDecline,
          isDanger: true,
          onPressed: () => unawaited(actions.reject()),
        ),
        CallButton(
          icon: call.video ? Icons.videocam : Icons.call,
          label: l10n.callAccept,
          isGo: true,
          onPressed: () => unawaited(actions.accept()),
        ),
      ],
      children: [
        Avatar(name: call.title, pictureId: call.pictureFileId, radius: 56),
        Semantics(
          header: true,
          child: Text(
            call.title,
            textAlign: TextAlign.center,
            style: context.texts.headlineSmall,
          ),
        ),
        Semantics(
          liveRegion: true,
          child: Text(incomingText(l10n, call), textAlign: TextAlign.center),
        ),
        if (call.isRecorded) ...[
          const _Recorded(),
          Text(l10n.callRecordedNotice, textAlign: TextAlign.center),
        ],
      ],
    );
  }
}

class _Notice extends StatelessWidget {
  const _Notice({required this.actions});

  final CallViewModel actions;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return _Centred(
      buttons: [
        OutlinedButton(
          onPressed: () => unawaited(actions.hangUp()),
          child: Text(l10n.cancelButton),
        ),
        FilledButton(
          onPressed: () => unawaited(actions.confirmRecording()),
          child: Text(l10n.callContinue),
        ),
      ],
      children: [
        Icon(Icons.fiber_manual_record, size: 56, color: context.colors.error),
        Semantics(
          header: true,
          liveRegion: true,
          child: Text(
            l10n.callRecordedTitle,
            textAlign: TextAlign.center,
            style: context.texts.headlineSmall,
          ),
        ),
        Text(l10n.callRecordedNotice, textAlign: TextAlign.center),
      ],
    );
  }
}

/// The sign of a recording.
class _Recorded extends StatelessWidget {
  const _Recorded();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Semantics(
      container: true,
      liveRegion: true,
      label: l10n.callRecordedTitle,
      excludeSemantics: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: context.colors.errorContainer,
          borderRadius: BorderRadius.circular(Sizes.corner),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: Space.s,
            vertical: Space.xs,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            spacing: Space.xs,
            children: [
              Icon(
                Icons.fiber_manual_record,
                size: 16,
                color: context.colors.onErrorContainer,
              ),
              Flexible(
                child: Text(
                  l10n.callRecordingActive,
                  style: context.texts.bodySmall?.copyWith(
                    color: context.colors.onErrorContainer,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Running extends StatelessWidget {
  const _Running({
    required this.call,
    required this.state,
    required this.actions,
  });

  final CallSession call;
  final CallViewState state;
  final CallViewModel actions;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final status = callStatusText(l10n, call.phase);
    final sharer = call.members
        .where((m) => !m.isSelf && m.isSharing)
        .firstOrNull;
    final controls = [
      CallButton(
        icon: call.isMuted ? Icons.mic_off : Icons.mic,
        label: call.isMuted ? l10n.callUnmute : l10n.callMute,
        onPressed: () => unawaited(actions.toggleMicrophone()),
      ),
      CallButton(
        icon: Icons.volume_up,
        label: l10n.callSpeaker,
        toggled: call.isSpeakerOn,
        onPressed: () => unawaited(actions.toggleSpeaker()),
      ),
      if (state.settings.videoEnabled)
        CallButton(
          icon: call.isCameraOn ? Icons.videocam : Icons.videocam_off,
          label: l10n.callCamera,
          toggled: call.isCameraOn,
          onPressed: () => unawaited(actions.toggleCamera()),
        ),
      if (call.isCameraOn)
        CallButton(
          icon: Icons.cameraswitch,
          label: l10n.callSwitchCamera,
          onPressed: () => unawaited(actions.switchCamera()),
        ),
      if (call.canShare &&
          (call.isSharing || state.settings.screenSharingEnabled))
        CallButton(
          icon: call.isSharing ? Icons.stop_screen_share : Icons.screen_share,
          label: call.isSharing ? l10n.callStopShare : l10n.callShareScreen,
          onPressed: () => unawaited(actions.toggleScreen()),
        ),
      CallButton(
        icon: Icons.call_end,
        label: call.isGroup ? l10n.callLeave : l10n.callHangUp,
        isDanger: true,
        onPressed: () => unawaited(actions.hangUp()),
      ),
    ];
    return Column(
      children: [
        Row(
          children: [
            IconButton(
              tooltip: l10n.callMinimise,
              icon: const Icon(Icons.keyboard_arrow_down),
              onPressed: () => actions.setMinimised(value: true),
            ),
            Expanded(
              child: Column(
                children: [
                  Semantics(
                    header: true,
                    child: Text(
                      call.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: context.texts.titleMedium,
                    ),
                  ),
                  if (status != null)
                    Semantics(liveRegion: true, child: Text(status))
                  else
                    CallDuration(since: call.connectedAt),
                ],
              ),
            ),
            if (call.isGroup)
              IconButton(
                tooltip: l10n.callPeople,
                // How many are in it.
                icon: Badge.count(
                  count: call.members.length,
                  backgroundColor: context.colors.primary,
                  textColor: context.colors.onPrimary,
                  child: const Icon(Icons.group),
                ),
                onPressed: () => unawaited(
                  showModalBottomSheet<void>(
                    context: context,
                    isScrollControlled: true,
                    builder: (_) => const CallPeople(),
                  ),
                ),
              )
            else
              const SizedBox.square(dimension: Sizes.touchTarget),
          ],
        ),
        if (call.isRecorded) const _Recorded(),
        if (call.isSharing || sharer != null)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Space.m),
            child: Semantics(
              liveRegion: true,
              child: Text(
                call.isSharing
                    ? l10n.callYouShare
                    : l10n.callSharesScreen(sharer!.person.name),
                textAlign: TextAlign.center,
                style: context.texts.bodySmall,
              ),
            ),
          ),
        Expanded(
          child: Padding(
            padding: const EdgeInsets.all(Space.s),
            child: CallStage(call: call),
          ),
        ),
        ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.sizeOf(context).height * 0.4,
          ),
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(Space.s),
            child: Wrap(
              alignment: WrapAlignment.center,
              spacing: Space.xs,
              runSpacing: Space.s,
              children: controls,
            ),
          ),
        ),
      ],
    );
  }
}

/// How long the call runs, counted on.
class CallDuration extends StatefulWidget {
  /// Since [since]; zero without it.
  const CallDuration({required this.since, super.key});

  /// When people began to talk.
  final DateTime? since;

  @override
  State<CallDuration> createState() => _CallDurationState();
}

class _CallDurationState extends State<CallDuration> {
  late final Timer _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => setState(() {}));
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Text(
    formatDuration(
      widget.since == null
          ? Duration.zero
          : DateTime.now().difference(widget.since!),
    ),
  );
}
