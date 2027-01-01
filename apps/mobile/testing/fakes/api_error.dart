import 'package:dio/dio.dart';
import 'package:mobile/shared/errors/api_error.dart';

/// The error of an answer with this status and code; without a status, no
/// answer came.
ApiError testApiError([int? status, String? code]) {
  final request = RequestOptions();
  return ApiError.from(
    DioException(
      requestOptions: request,
      response: status == null
          ? null
          : Response<dynamic>(
              requestOptions: request,
              statusCode: status,
              data: <String, dynamic>{'code': code},
            ),
    ),
  );
}
