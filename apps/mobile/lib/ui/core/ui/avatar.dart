import 'dart:io';

import 'package:material_ui/material_ui.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/picture_scope.dart';

/// The picture of a person or a group, or its first letter. Only decoration:
/// the name always stands next to it.
class Avatar extends StatefulWidget {
  /// [isOnline] adds a dot; say it in words next to it too.
  const Avatar({
    required this.name,
    this.pictureId,
    this.isOnline = false,
    this.radius = 22,
    super.key,
  });

  /// Whose it is.
  final String name;

  /// The file of the picture.
  final String? pictureId;

  /// Whether they are online.
  final bool isOnline;

  /// Its size.
  final double radius;

  @override
  State<Avatar> createState() => _AvatarState();
}

class _AvatarState extends State<Avatar> {
  Future<String>? _picture;
  String? _id;

  @override
  Widget build(BuildContext context) {
    if (_id != widget.pictureId) {
      _id = widget.pictureId;
      final id = _id;
      _picture = id == null
          ? null
          : PictureScope.of(context)?.call(id, isSmall: true);
    }
    final letter = widget.name.trim().isEmpty
        ? '#'
        : widget.name.trim().characters.first.toUpperCase();
    final size = widget.radius * 2;
    final fallback = Center(
      // As large as its circle asks for.
      child: SizedBox.square(
        dimension: widget.radius * 1.15,
        child: FittedBox(
          child: Text(
            letter,
            textScaler: TextScaler.noScaling,
            style: context.texts.bodyMedium?.copyWith(
              color: context.colors.onSecondaryContainer,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ),
    );
    return ExcludeSemantics(
      child: SizedBox.square(
        dimension: size,
        child: Stack(
          fit: StackFit.expand,
          children: [
            ClipOval(
              child: ColoredBox(
                color: context.colors.secondaryContainer,
                child: FutureBuilder<String>(
                  future: _picture,
                  builder: (context, snapshot) => snapshot.data == null
                      ? fallback
                      : Image.file(
                          File(snapshot.data!),
                          fit: BoxFit.cover,
                          errorBuilder: (_, _, _) => fallback,
                        ),
                ),
              ),
            ),
            if (widget.isOnline)
              PositionedDirectional(
                end: 0,
                bottom: 0,
                child: Container(
                  width: widget.radius * 0.55,
                  height: widget.radius * 0.55,
                  decoration: BoxDecoration(
                    color: context.statusColors.success,
                    shape: BoxShape.circle,
                    border: Border.all(color: context.colors.surface, width: 2),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
