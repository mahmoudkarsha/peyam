import 'package:material_ui/material_ui.dart';

/// Bars of a sound, from the start edge. With [onSeek] a tap or drag jumps.
class Waveform extends StatelessWidget {
  /// [progress] from 0 to 1 is drawn in [played].
  const Waveform({
    required this.peaks,
    required this.progress,
    required this.played,
    required this.rest,
    this.onSeek,
    this.label,
    this.value,
    super.key,
  });

  /// The heights, 0 to 1.
  final List<double> peaks;

  /// How far it played.
  final double progress;

  /// The colour of the part that played.
  final Color played;

  /// The colour of the rest.
  final Color rest;

  /// Jumps to a part of it.
  final ValueChanged<double>? onSeek;

  /// What a screen reader calls it.
  final String? label;

  /// Where it is, in words.
  final String? value;

  @override
  Widget build(BuildContext context) {
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final paint = CustomPaint(
      size: const Size(double.infinity, 32),
      painter: _Bars(peaks, progress, played, rest, rtl: rtl),
    );
    final seek = onSeek;
    if (seek == null) return ExcludeSemantics(child: paint);
    return Semantics(
      slider: true,
      label: label,
      value: value,
      onIncrease: () => seek((progress + 0.1).clamp(0, 1).toDouble()),
      onDecrease: () => seek((progress - 0.1).clamp(0, 1).toDouble()),
      increasedValue: value,
      decreasedValue: value,
      child: LayoutBuilder(
        builder: (context, box) {
          double at(Offset point) {
            final part = (point.dx / box.maxWidth).clamp(0.0, 1.0);
            return rtl ? 1 - part : part;
          }

          return GestureDetector(
            behavior: HitTestBehavior.opaque,
            excludeFromSemantics: true,
            onTapUp: (d) => seek(at(d.localPosition)),
            onHorizontalDragUpdate: (d) => seek(at(d.localPosition)),
            child: SizedBox(height: 48, child: Center(child: paint)),
          );
        },
      ),
    );
  }
}

class _Bars extends CustomPainter {
  _Bars(this.peaks, this.progress, this.played, this.rest, {required this.rtl});

  final List<double> peaks;
  final double progress;
  final Color played;
  final Color rest;
  final bool rtl;

  @override
  void paint(Canvas canvas, Size size) {
    if (peaks.isEmpty) return;
    const gap = 1.5;
    final width = ((size.width - gap * (peaks.length - 1)) / peaks.length)
        .clamp(1.0, 5.0);
    final paint = Paint();
    for (var i = 0; i < peaks.length; i++) {
      final height = (size.height * peaks[i]).clamp(3.0, size.height);
      final x = i * (width + gap);
      paint.color = (i + 0.5) / peaks.length <= progress ? played : rest;
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(
            rtl ? size.width - x - width : x,
            (size.height - height) / 2,
            width,
            height,
          ),
          Radius.circular(width / 2),
        ),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(_Bars old) =>
      old.progress != progress ||
      old.peaks != peaks ||
      old.played != played ||
      old.rtl != rtl;
}
