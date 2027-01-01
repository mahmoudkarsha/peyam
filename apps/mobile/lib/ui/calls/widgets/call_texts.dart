import 'package:mobile/domain/models/call.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';

/// Why a call is over, in words.
String callOverText(AppLocalizations l10n, CallEndReason reason) =>
    switch (reason) {
      CallEndReason.ended => l10n.callOverEnded,
      CallEndReason.rejected => l10n.callOverRejected,
      CallEndReason.noAnswer => l10n.callOverNoAnswer,
      CallEndReason.answeredElsewhere => l10n.callOverElsewhere,
      CallEndReason.failed => l10n.callOverFailed,
      CallEndReason.endedByModerator => l10n.callOverModerator,
      CallEndReason.removed => l10n.callOverRemoved,
    };

/// What a call that isn't talking yet is doing; null once it is, when the time
/// counts instead.
String? callStatusText(AppLocalizations l10n, CallPhase phase) =>
    switch (phase) {
      CallPhase.ringingOut => l10n.callRinging,
      CallPhase.reconnecting => l10n.callReconnecting,
      CallPhase.active => null,
      _ => l10n.connecting,
    };

/// What kind of call rings here.
String incomingText(AppLocalizations l10n, CallSession call) {
  if (call.isGroup) {
    return call.video ? l10n.callGroupVideo : l10n.callGroupVoice;
  }
  return call.video ? l10n.callIncomingVideo : l10n.callIncomingVoice;
}
