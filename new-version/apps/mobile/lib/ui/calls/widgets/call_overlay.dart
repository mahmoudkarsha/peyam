import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/l10n/app_localizations.dart';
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
    final (:isThere, :isMinimised, :title) = ref.watch(
      callViewModelProvider.select(
        (s) => (
          isThere: s.session != null,
          isMinimised: s.isMinimised,
          title: s.session?.title ?? '',
        ),
      ),
    );
    final isRecorded = ref.watch(
      callViewModelProvider.select((s) => s.session?.isRecorded ?? false),
    );
    final isFull = isThere && !isMinimised;
    _hearBack(full: isFull);
    final isBar = isThere && isMinimised;
    return Column(
      children: [
        if (isBar)
          Material(
            key: const ValueKey('call bar'),
            color: context.colors.primaryContainer,
            child: SafeArea(
              bottom: false,
              child: Semantics(
                button: true,
                child: InkWell(
                  onTap: () => ref
                      .read(callViewModelProvider.notifier)
                      .setMinimised(value: false),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(
                      minHeight: Sizes.touchTarget,
                      minWidth: double.infinity,
                    ),
                    child: Padding(
                      padding: const EdgeInsets.all(Space.s),
                      child: Text(
                        [
                          l10n.callReturn,
                          title,
                          if (isRecorded) l10n.callRecordingActive,
                        ].join(' · '),
                        textAlign: TextAlign.center,
                        style: context.texts.bodyMedium?.copyWith(
                          color: context.colors.onPrimaryContainer,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        Expanded(
          key: const ValueKey('app'),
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
      ],
    );
  }
}
