import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/voice/voice_repository_local.dart';
import 'package:mobile/ui/core/ui/chat_texts.dart';

void main() {
  const bars = VoiceRepositoryLocal.bars;

  test('the bars are averages with the loudest one at full height', () {
    expect(bars([0, 0, 0.5, 0.5, 1, 1, 0.25, 0.25], 4), [0.08, 0.5, 1.0, 0.25]);
    expect(bars([0.2, 0.8], 2), [0.25, 1.0]);
  });

  test('near silence stays flat', () {
    // A silent recording: every level sits at the recorder's floor.
    final silent = bars(List.filled(100, 0.05), 4);

    expect(silent, hasLength(4));
    expect(silent.every((v) => v < 0.11), isTrue);
  });

  test('a recording of nothing is flat bars', () {
    expect(bars(const [], 5), List.filled(5, 0.08));
  });

  test('the clock of a voice note and of a call', () {
    expect(formatDuration(Duration.zero), '0:00');
    expect(formatDuration(const Duration(seconds: 12)), '0:12');
    expect(formatDuration(const Duration(minutes: 10, seconds: 5)), '10:05');
    expect(formatDuration(const Duration(minutes: 59, seconds: 59)), '59:59');
    expect(formatDuration(const Duration(minutes: 61)), '1:01:00');
    expect(
      formatDuration(const Duration(hours: 1, minutes: 2, seconds: 3)),
      '1:02:03',
    );
  });
}
