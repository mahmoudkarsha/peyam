import 'package:sdk_api/sdk_api.dart';
import 'package:test/test.dart';

void main() {
  test('the client talks to the address it gets', () {
    final api = SdkApi(basePathOverride: 'https://api.example.com');

    expect(api.dio.options.baseUrl, 'https://api.example.com');
    expect(api.getMembersApi(), isNotNull);
  });
}
