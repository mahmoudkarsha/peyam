import 'package:flutter/widgets.dart';
import 'package:mobile/domain/models/call.dart';

/// Draws the picture of a call. The app's wiring provides it, so that the
/// screens don't know where pictures come from.
class VideoScope extends InheritedWidget {
  /// Around the whole app.
  const VideoScope({required this.view, required super.child, super.key});

  /// Draws `feed`; `contain` shows the whole picture, as for a shared screen.
  final Widget Function(
    VideoFeed feed, {
    required bool mirror,
    required bool contain,
  })
  view;

  /// The scope, if there is one.
  static VideoScope? of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<VideoScope>();

  @override
  bool updateShouldNotify(VideoScope oldWidget) => false;
}
