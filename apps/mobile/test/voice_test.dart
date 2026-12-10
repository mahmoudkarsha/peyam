import 'package:flutter_test/flutter_test.dart';
import 'package:messenger_mobile/ui/voice/voice_cache.dart';

void main() {
  test('downsample buckets, normalises to the loudest and keeps a floor', () {
    final peaks = downsample([0, 0, 0.5, 0.5, 1, 1, 0.25, 0.25], 4);
    expect(peaks, [0.08, 0.5, 1.0, 0.25]);
  });

  test('downsample keeps near-silence flat when given a minimum peak', () {
    // A silent recording: every level sits at the recorder's 0.05 floor.
    final silent = downsample(List.filled(100, 0.05), 4, 0.5);
    expect(silent.every((v) => v < 0.11), isTrue);
    // Real speech above the minimum still fills the bars.
    expect(downsample([0.2, 0.8], 2, 0.5), [0.25, 1.0]);
  });

  test('downsample of nothing is flat bars', () {
    expect(downsample(const [], 5), List.filled(5, 0.08));
  });

  test('placeholder bars are stable per id and in range', () {
    final a = placeholderPeaks('m1');
    expect(a, placeholderPeaks('m1'));
    expect(a, isNot(placeholderPeaks('m2')));
    expect(a.length, kWaveBars);
    expect(a.every((v) => v >= 0.25 && v < 0.9), isTrue);
  });

  test('formatClock', () {
    expect(formatClock(Duration.zero), '0:00');
    expect(formatClock(const Duration(seconds: 12)), '0:12');
    expect(formatClock(const Duration(minutes: 10, seconds: 5)), '10:05');
    expect(formatClock(const Duration(hours: 1, minutes: 2, seconds: 3)), '1:02:03');
  });
}
