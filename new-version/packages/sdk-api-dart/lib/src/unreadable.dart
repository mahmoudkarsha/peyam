import 'package:dio/dio.dart';

/// The generated calls make this failure when an answer can't be read, after
/// every interceptor of dio has run. The app sets it to make its own error of
/// it.
DioException Function(DioException failure) onUnreadableAnswer = (failure) =>
    failure;

/// What the generated code throws instead of a plain [DioException].
DioException unreadableAnswer({
  required RequestOptions requestOptions,
  Response<dynamic>? response,
  DioExceptionType type = DioExceptionType.unknown,
  Object? error,
  StackTrace? stackTrace,
}) => onUnreadableAnswer(
  DioException(
    requestOptions: requestOptions,
    response: response,
    type: type,
    error: error,
    stackTrace: stackTrace,
  ),
);
