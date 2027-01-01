import 'package:dio/dio.dart';
import 'package:sdk_api/sdk_api.dart';
import 'package:test/test.dart';

/// Answers every request with the same text.
class _Answers implements HttpClientAdapter {
  _Answers(this.text);

  final String text;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async => ResponseBody.fromString(
    text,
    200,
    headers: {
      Headers.contentTypeHeader: ['application/json'],
    },
  );

  @override
  void close({bool force = false}) {}
}

void main() {
  late SdkApi api;
  final before = onUnreadableAnswer;
  setUp(() {
    api = SdkApi(basePathOverride: 'https://api.example.com');
    api.dio.httpClientAdapter = _Answers('{"items": 7}');
  });
  tearDown(() => onUnreadableAnswer = before);

  test('an answer that is not as promised fails, with its address', () {
    expect(
      api.getMembersApi().getMyMemberProfile(),
      throwsA(
        isA<DioException>()
            .having((e) => e.requestOptions.path, 'path', isNotEmpty)
            .having((e) => e.response?.statusCode, 'status', 200),
      ),
    );
  });

  test('the app can make an error of its own of it', () {
    onUnreadableAnswer = (failure) =>
        failure.copyWith(message: 'made by the app');

    expect(
      api.getMembersApi().getMyMemberProfile(),
      throwsA(
        isA<DioException>().having(
          (e) => e.message,
          'message',
          'made by the app',
        ),
      ),
    );
  });
}
