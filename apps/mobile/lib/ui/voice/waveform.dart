import 'package:flutter/material.dart';

/// Waveform bars with a played/rest split. Tap or drag to seek when [onSeek] is set.
class Waveform extends StatelessWidget {
  const Waveform({
    super.key,
    required this.peaks,
    required this.progress,
    required this.played,
    required this.rest,
    this.onSeek,
    this.height = 28,
    this.semanticLabel,
    this.semanticValue,
  });

  final List<double> peaks;
  final double progress;
  final Color played;
  final Color rest;
  final ValueChanged<double>? onSeek;
  final double height;
  final String? semanticLabel;
  final String? semanticValue;

  @override
  Widget build(BuildContext context) {
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final paint = CustomPaint(
      size: Size(double.infinity, height),
      painter: _WavePainter(peaks: peaks, progress: progress, played: played, rest: rest, rtl: rtl),
    );
    if (onSeek == null) return SizedBox(height: height, child: paint);
    return Semantics(
      label: semanticLabel,
      value: semanticValue,
      slider: true,
      onIncrease: () => onSeek!((progress + 0.05).clamp(0, 1)),
      onDecrease: () => onSeek!((progress - 0.05).clamp(0, 1)),
      child: LayoutBuilder(
        builder: (context, box) {
          double ratio(Offset p) {
            final x = (p.dx / box.maxWidth).clamp(0.0, 1.0);
            return rtl ? 1 - x : x;
          }

          return GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTapUp: (d) => onSeek!(ratio(d.localPosition)),
            onHorizontalDragUpdate: (d) => onSeek!(ratio(d.localPosition)),
            child: SizedBox(height: height, child: paint),
          );
        },
      ),
    );
  }
}

class _WavePainter extends CustomPainter {
  _WavePainter({required this.peaks, required this.progress, required this.played, required this.rest, required this.rtl});
  final List<double> peaks;
  final double progress;
  final Color played;
  final Color rest;
  final bool rtl;

  @override
  void paint(Canvas canvas, Size size) {
    if (peaks.isEmpty) return;
    const gap = 2.0;
    final n = peaks.length;
    final w = ((size.width - gap * (n - 1)) / n).clamp(1.5, 6.0);
    final total = w * n + gap * (n - 1);
    var x = (size.width - total) / 2;
    final p = Paint()..style = PaintingStyle.fill;
    for (var i = 0; i < n; i++) {
      final idx = rtl ? n - 1 - i : i;
      final h = (size.height * peaks[idx].clamp(0.12, 1.0)).clamp(3.0, size.height);
      final done = (idx + 0.5) / n <= progress;
      p.color = done ? played : rest;
      canvas.drawRRect(
        RRect.fromRectAndRadius(Rect.fromLTWH(x, (size.height - h) / 2, w, h), Radius.circular(w / 2)),
        p,
      );
      x += w + gap;
    }
  }

  @override
  bool shouldRepaint(_WavePainter old) =>
      old.progress != progress || old.peaks != peaks || old.played != played || old.rest != rest || old.rtl != rtl;
}

/// Scrolling live level bars while recording (newest at the end).
class LiveBars extends StatelessWidget {
  const LiveBars({super.key, required this.levels, required this.active, this.bars = 36});
  final List<double> levels;
  final bool active;
  final int bars;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final padded = List.generate(bars, (i) {
      final j = levels.length - bars + i;
      return j >= 0 ? levels[j] : 0.0;
    });
    return ExcludeSemantics(
      child: SizedBox(
        height: 28,
        child: CustomPaint(
          size: const Size(double.infinity, 28),
          painter: _LivePainter(
            levels: padded,
            color: active ? scheme.primary : scheme.onSurfaceVariant.withValues(alpha: 0.5),
            rtl: Directionality.of(context) == TextDirection.rtl,
          ),
        ),
      ),
    );
  }
}

class _LivePainter extends CustomPainter {
  _LivePainter({required this.levels, required this.color, required this.rtl});
  final List<double> levels;
  final Color color;
  final bool rtl;

  @override
  void paint(Canvas canvas, Size size) {
    const w = 3.0, gap = 2.0;
    final p = Paint()..color = color;
    final fit = ((size.width + gap) / (w + gap)).floor().clamp(0, levels.length);
    final shown = levels.sublist(levels.length - fit);
    for (var i = 0; i < shown.length; i++) {
      // Newest bar at the end edge.
      final fromEnd = shown.length - 1 - i;
      final xEnd = size.width - fromEnd * (w + gap);
      final x = rtl ? size.width - xEnd : xEnd - w;
      final h = (size.height * shown[i].clamp(0.1, 1.0)).clamp(3.0, size.height);
      canvas.drawRRect(RRect.fromRectAndRadius(Rect.fromLTWH(x, (size.height - h) / 2, w, h), const Radius.circular(1.5)), p);
    }
  }

  @override
  bool shouldRepaint(_LivePainter old) => true;
}

