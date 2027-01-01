import 'package:flutter/widgets.dart';
import 'package:mobile/domain/models/chat.dart';

/// What the screen of messages needs from voice notes. The app's wiring provides
/// it, so the two parts don't import each other.
class VoiceScope extends InheritedWidget {
  /// Around the whole app.
  const VoiceScope({
    required this.note,
    required this.composer,
    required super.child,
    super.key,
  });

  /// Plays a stored note or sound file.
  final Widget Function(String messageId, String fileId, Color color) note;

  /// The row under the messages: `input` while nothing is recorded, and the
  /// button to record at its end when `canRecord`.
  final Widget Function({
    required Widget input,
    required bool canRecord,
    required void Function(Attachment recording) onSend,
  })
  composer;

  /// The scope, if there is one.
  static VoiceScope? of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<VoiceScope>();

  @override
  bool updateShouldNotify(VoiceScope oldWidget) => false;
}
