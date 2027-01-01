import 'package:flutter/widgets.dart';

/// Loads a picture as a file on the phone. The app's wiring provides it, so
/// that every list can draw pictures without knowing where they come from.
typedef PictureLoader = Future<String> Function(
  String fileId, {
  required bool isSmall,
});

/// Hands the [PictureLoader] down.
class PictureScope extends InheritedWidget {
  /// Around the whole app.
  const PictureScope({required this.load, required super.child, super.key});

  /// Gives the file of a picture.
  final PictureLoader load;

  /// The loader, if there is one.
  static PictureLoader? of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<PictureScope>()?.load;

  @override
  bool updateShouldNotify(PictureScope oldWidget) => false;
}
