import 'package:material_ui/material_ui.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';

/// The frame of every screen: its title, the way back, its buttons, and the
/// content (FLUTTER-SCREEN-04).
class AppScreen extends StatelessWidget {
  /// [body] scrolls by itself when it can be longer than the window.
  const AppScreen({
    required this.title,
    required this.body,
    this.actions = const [],
    super.key,
  });

  /// The screen's name.
  final String title;

  /// The screen's main buttons, at the top on the right.
  final List<Widget> actions;

  /// The content.
  final Widget body;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(title),
      actions: actions,
      actionsPadding: const EdgeInsetsDirectional.only(end: Space.s),
    ),
    body: SafeArea(
      child: Align(
        alignment: AlignmentDirectional.topStart,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: Sizes.contentWidth),
          child: body,
        ),
      ),
    ),
  );
}
