import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/shared/links.dart';

void main() {
  test('only web and mail addresses are links', () {
    final parts = linkParts(
      'a https://example.com/x. javascript:alert(1) file:///etc '
      'intent://y mailto:a@example.com',
    );

    expect(
      [for (final part in parts) ?part.link?.toString()],
      ['https://example.com/x', 'mailto:a@example.com'],
    );
    expect(parts.map((p) => p.text).join(), startsWith('a https://'));
  });
}
