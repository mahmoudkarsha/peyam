import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/notice.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/error_box.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/recording_notice/view_models/recording_notice_view_model.dart';

/// Covers the app while there is a notice about recording that the person
/// hasn't confirmed.
class RecordingNoticeGate extends ConsumerWidget {
  /// Around the screens of a signed-in person.
  const RecordingNoticeGate({required this.child, super.key});

  /// The screens.
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final notice = ref.watch(recordingNoticeViewModelProvider).value;
    return Stack(
      fit: StackFit.expand,
      children: [
        // Nothing behind can be reached, also not by a screen reader.
        ExcludeSemantics(
          excluding: notice != null,
          child: ExcludeFocus(excluding: notice != null, child: child),
        ),
        if (notice != null) _Notice(notice: notice),
      ],
    );
  }
}

class _Notice extends ConsumerStatefulWidget {
  const _Notice({required this.notice});

  final RecordingNotice notice;

  @override
  ConsumerState<_Notice> createState() => _NoticeState();
}

class _NoticeState extends ConsumerState<_Notice> {
  String? _problem;
  bool _busy = false;

  Future<void> _confirm() async {
    final l10n = AppLocalizations.of(context);
    setState(() {
      _busy = true;
      _problem = null;
    });
    try {
      await ref
          .read(recordingNoticeViewModelProvider.notifier)
          .confirm(widget.notice);
    } on Exception catch (error) {
      if (mounted) setState(() => _problem = failureText(l10n, error));
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final isOn = widget.notice.recordingEnabled;
    return Material(
      color: context.colors.surface,
      child: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(Space.l),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: Sizes.formWidth),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: Space.m,
                children: [
                  Icon(
                    isOn ? Icons.fiber_manual_record : Icons.voice_over_off,
                    size: 48,
                    color: isOn ? context.colors.error : null,
                  ),
                  Semantics(
                    header: true,
                    liveRegion: true,
                    child: Text(
                      isOn ? l10n.recordingOnTitle : l10n.recordingOffTitle,
                      textAlign: TextAlign.center,
                      style: context.texts.headlineSmall,
                    ),
                  ),
                  Text(
                    isOn ? l10n.recordingOnBody : l10n.recordingOffBody,
                    textAlign: TextAlign.center,
                  ),
                  if (_problem case final problem?) ErrorBox(problem),
                  FilledButton(
                    onPressed: _busy ? null : _confirm,
                    child: Text(l10n.recordingConfirm),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
