import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/calls/view_models/call_view_model.dart';
import 'package:mobile/ui/calls/widgets/call_screen.dart';
import 'package:mobile/ui/calls/widgets/call_texts.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';

/// Puts the call above every screen of the app, or as a bar on top when it is
/// minimised, and says how it ended.
class CallOverlay extends ConsumerStatefulWidget {
  /// [backButtons] is the router's, so that "back" minimises the call.
  const CallOverlay({
    required this.child,
    required this.backButtons,
    super.key,
  });

  /// The app.
  final Widget child;

  /// Who hears the back button of Android.
  final BackButtonDispatcher backButtons;

  @override
  ConsumerState<CallOverlay> createState() => _CallOverlayState();
}

class _CallOverlayState extends ConsumerState<CallOverlay> {
  final _navigator = GlobalKey<NavigatorState>();
  ChildBackButtonDispatcher? _back;

  Future<bool> _onBack() async {
    final navigator = _navigator.currentState;
    // First a sheet or a question of the call.
    if (navigator != null && navigator.canPop()) {
      navigator.pop();
    } else {
      ref.read(callViewModelProvider.notifier).setMinimised(value: true);
    }
    return true;
  }

  void _hearBack({required bool full}) {
    if (full) {
      final back = _back ??=
          widget.backButtons.createChildBackButtonDispatcher()
            ..addCallback(_onBack);
      back.takePriority();
    } else if (_back case final back?) {
      back.removeCallback(_onBack);
      widget.backButtons.forget(back);
      _back = null;
    }
  }

  @override
  void dispose() {
    _hearBack(full: false);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    ref.listen(callNoticeProvider, (_, next) {
      final notice = next.value;
      if (notice == null) return;
      final text = switch (notice) {
        CallOver(:final reason) => callOverText(l10n, reason),
        CallProblem(:final error) => failureText(l10n, error),
        CallPermissionMissing(isCamera: false) => l10n.microphoneRefused,
        CallPermissionMissing(isCamera: true) => l10n.permissionRefused,
      };
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
    });
    final (:isThere, :isMinimised) = ref.watch(
      callViewModelProvider.select(
        (s) => (isThere: s.session != null, isMinimised: s.isMinimised),
      ),
    );
    final isFull = isThere && !isMinimised;
    _hearBack(full: isFull);
    final isBar = isThere && isMinimised;
    return Column(
      children: [
        if (isBar) const _CallBar(),
        Expanded(
          key: const ValueKey('app'),
          // The screens of the app hide what was painted before them from
          // screen readers; this keeps the bar above them readable.
          child: Semantics(
            container: true,
            child: Stack(
              fit: StackFit.expand,
              children: [
                // Nothing behind the call can be reached, also not by a screen
                // reader.
                ExcludeSemantics(
                  excluding: isFull,
                  child: ExcludeFocus(
                    excluding: isFull,
                    child: MediaQuery.removePadding(
                      context: context,
                      removeTop: isBar,
                      child: widget.child,
                    ),
                  ),
                ),
                if (isFull)
                  HeroControllerScope.none(
                    child: Navigator(
                      key: _navigator,
                      pages: const [MaterialPage<void>(child: CallScreen())],
                      onDidRemovePage: (_) {},
                    ),
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// The minimised call: a tap brings it back, and it can be left from here.
class _CallBar extends ConsumerWidget {
  const _CallBar() : super(key: const ValueKey('call bar'));

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final call = ref.watch(callViewModelProvider.select((s) => s.session));
    if (call == null) return const SizedBox.shrink();
    final actions = ref.read(callViewModelProvider.notifier);
    final style = context.texts.bodyMedium?.copyWith(
      color: context.colors.onPrimaryContainer,
    );
    final status = callStatusText(l10n, call.phase);
    return Material(
      color: context.colors.primaryContainer,
      child: SafeArea(
        bottom: false,
        child: Row(
          children: [
            Expanded(
              child: Semantics(
                button: true,
                child: InkWell(
                  onTap: () => actions.setMinimised(value: false),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(
                      minHeight: Sizes.touchTarget,
                    ),
                    child: Padding(
                      padding: const EdgeInsets.all(Space.s),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(
                            [
                              l10n.callReturn,
                              call.title,
                              if (call.isRecorded) l10n.callRecordingActive,
                            ].join(' · '),
                            textAlign: TextAlign.center,
                            style: style,
                          ),
                          DefaultTextStyle.merge(
                            style: style,
                            child: status != null
                                ? Text(status)
                                : CallDuration(since: call.connectedAt),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
            // The bar is above the app's screens: it has no place for a tooltip.
            IconButton(
              icon: Icon(
                Icons.call_end,
                semanticLabel: call.isGroup ? l10n.callLeave : l10n.callHangUp,
              ),
              color: context.colors.error,
              onPressed: () => unawaited(actions.hangUp()),
            ),
          ],
        ),
      ),
    );
  }
}
