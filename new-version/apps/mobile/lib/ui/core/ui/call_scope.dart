import 'package:flutter/widgets.dart';
import 'package:mobile/domain/models/chat.dart';

/// What the screen of messages needs from calls. The app's wiring provides it,
/// so the two parts don't import each other.
class CallScope extends InheritedWidget {
  /// Around the whole app.
  const CallScope({
    required this.buttons,
    required this.banner,
    required super.child,
    super.key,
  });

  /// The buttons to call.
  final Widget Function(Conversation conversation) buttons;

  /// The way into a call that goes on.
  final Widget Function(Conversation conversation) banner;

  /// The scope, if there is one.
  static CallScope? of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<CallScope>();

  @override
  bool updateShouldNotify(CallScope oldWidget) => false;
}
