import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';

/// One answer of the pretended API.
class Answer {
  /// JSON with a status.
  const Answer([this.body, this.status = 200, this.headers = const {}]);

  /// A Problem Details answer.
  Answer.problem(int status, String code)
    : this({'status': status, 'code': code}, status);

  /// The body; null is sent as `null`.
  final Object? body;

  /// The status.
  final int status;

  /// Extra headers.
  final Map<String, List<String>> headers;
}

/// Answers by method and path, and records the requests.
class ApiAdapter implements HttpClientAdapter {
  /// Keys are "GET /v1/me".
  ApiAdapter([Map<String, Answer>? answers]) : answers = answers ?? {};

  /// What to answer; a missing one is `200 {}`.
  final Map<String, Answer> answers;

  /// No answer comes at all.
  bool isOffline = false;

  /// Every request that came.
  final requests = <RequestOptions>[];

  /// "GET /v1/me" of every request.
  List<String> get calls => [
    for (final request in requests) '${request.method} ${request.uri.path}',
  ];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    if (isOffline) {
      throw DioException.connectionError(
        requestOptions: options,
        reason: 'offline',
      );
    }
    final answer =
        answers['${options.method} ${options.uri.path}'] ??
        const Answer(<String, Object>{});
    return ResponseBody.fromString(
      jsonEncode(answer.body),
      answer.status,
      headers: {
        Headers.contentTypeHeader: [
          if (answer.status < 400)
            Headers.jsonContentType
          else
            'application/problem+json',
        ],
        ...answer.headers,
      },
    );
  }

  @override
  void close({bool force = false}) {}
}
