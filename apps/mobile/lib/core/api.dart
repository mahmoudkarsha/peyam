import 'dart:async';

import 'package:dio/dio.dart';

/// Error from the Messenger API: `{ statusCode, error, message, code? }`.
class ApiException implements Exception {
  ApiException(this.message, {this.status = 0, this.code});

  final String message;
  final int status;
  final String? code;

  @override
  String toString() => message;
}

/// REST client. Mobile authenticates with `Authorization: Bearer <session token>`
/// (Better Auth bearer plugin); the token is refreshed from the `set-auth-token` header.
class Api {
  Api({required this.baseUrl, required this.token, required this.onToken, required this.onUnauthorized}) {
    dio = Dio(BaseOptions(
      baseUrl: '$baseUrl/api',
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 60),
      headers: {'accept': 'application/json'},
    ));
    dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        final t = await token();
        lastToken = t;
        if (t != null && t.isNotEmpty) options.headers['authorization'] = 'Bearer $t';
        handler.next(options);
      },
      onResponse: (response, handler) {
        final fresh = response.headers.value('set-auth-token');
        if (fresh != null && fresh.isNotEmpty) {
          lastToken = fresh;
          unawaited(onToken(fresh));
        }
        handler.next(response);
      },
    ));
  }

  final String baseUrl;
  final Future<String?> Function() token;
  final Future<void> Function(String token) onToken;
  final void Function() onUnauthorized;
  late final Dio dio;

  /// Last bearer token used (synchronous access for image/audio/video headers).
  String? lastToken;

  Map<String, String> get mediaHeaders => lastToken == null ? const {} : {'authorization': 'Bearer $lastToken'};

  Future<Map<String, String>> authHeaders() async {
    final t = await token();
    return t == null ? {} : {'authorization': 'Bearer $t'};
  }

  String fileUrl(String fileId) => '$baseUrl/api/files/$fileId';
  String absolute(String path) => path.startsWith('http') ? path : '$baseUrl$path';

  Future<T> get<T>(String path, {Map<String, dynamic>? query}) =>
      _wrap(() => dio.get<T>(path, queryParameters: query));

  Future<T> post<T>(String path, {Object? body}) => _wrap(() => dio.post<T>(path, data: body ?? {}));

  Future<T> patch<T>(String path, {Object? body}) => _wrap(() => dio.patch<T>(path, data: body ?? {}));

  Future<T> put<T>(String path, {Object? body}) => _wrap(() => dio.put<T>(path, data: body ?? {}));

  Future<T> delete<T>(String path, {Object? body}) => _wrap(() => dio.delete<T>(path, data: body));

  /// Raw response (needed to read `set-auth-token` on sign-in/registration).
  Future<Response<dynamic>> postRaw(String path, {Object? body}) async {
    try {
      return await dio.post<dynamic>(path, data: body ?? {});
    } on DioException catch (e) {
      throw _map(e);
    }
  }

  Future<Map<String, dynamic>> upload(
    String filePath,
    String fileName, {
    String purpose = 'message',
    void Function(double progress)? onProgress,
    CancelToken? cancel,
  }) {
    return _wrap<Map<String, dynamic>>(() async {
      final form = FormData.fromMap({'file': await MultipartFile.fromFile(filePath, filename: fileName)});
      return dio.post<Map<String, dynamic>>(
        '/files',
        queryParameters: {'purpose': purpose},
        data: form,
        cancelToken: cancel,
        options: Options(sendTimeout: const Duration(minutes: 30), receiveTimeout: const Duration(minutes: 30)),
        onSendProgress: (sent, total) {
          if (total > 0) onProgress?.call(sent / total);
        },
      );
    });
  }

  Future<T> _wrap<T>(Future<Response<T>> Function() fn) async {
    try {
      final res = await fn();
      return res.data as T;
    } on DioException catch (e) {
      throw _map(e);
    }
  }

  ApiException _map(DioException e) {
    final status = e.response?.statusCode ?? 0;
    if (status == 401) onUnauthorized();
    final data = e.response?.data;
    if (data is Map) {
      final msg = data['message'];
      return ApiException(
        msg is List ? msg.join(', ') : (msg?.toString() ?? e.message ?? 'Error'),
        status: status,
        code: data['code']?.toString(),
      );
    }
    if (e.type == DioExceptionType.connectionError || e.type == DioExceptionType.connectionTimeout) {
      return ApiException('Network error', code: 'NETWORK');
    }
    return ApiException(e.message ?? 'Error', status: status);
  }
}
