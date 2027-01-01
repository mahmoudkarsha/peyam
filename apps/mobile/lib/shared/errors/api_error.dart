import 'package:dio/dio.dart';

import 'generated/error_code.dart';

/// One field that the API refused. `field` is where it is, such as
/// `items[0].quantity`.
typedef FieldProblem = ({String field, String code});

/// A failed call to the API: the only error that calls of the generated client
/// throw (DES-ERR-08).
///
/// It is a [DioException], because dio lets nothing else through. Code catches
/// [ApiError] and doesn't need to know.
class ApiError extends DioException {
  ApiError._({
    required super.requestOptions,
    required this.code,
    required this.rawCode,
    required this.fields,
    required this.traceId,
    super.response,
    super.type,
    super.error,
    super.stackTrace,
  }) : super(message: '${code.code} (${response?.statusCode ?? 'no answer'})');

  /// Reads the Problem Details in the API's answer (DES-ERR-05).
  factory ApiError.from(DioException failure) {
    final body = switch (failure.response?.data) {
      final Map<String, dynamic> problem => problem,
      _ =>
        const <
          String,
          dynamic
        >{}, // not our API's answer, such as a gateway's HTML page
    };
    return ApiError._(
      requestOptions: failure.requestOptions,
      response: failure.response,
      type: failure.type,
      error: failure.error,
      stackTrace: failure.stackTrace,
      code: ErrorCode.fromCode('${body['code']}') ?? ErrorCode.internalError,
      rawCode: body['code'] as String?,
      traceId: body['traceId'] as String?,
      fields: [
        for (final entry
            in body['errors'] as List<dynamic>? ?? const <dynamic>[])
          if (entry case {
            'field': final String field,
            'code': final String code,
          })
            (field: field, code: code),
      ],
    );
  }

  /// The code in the error catalog. [ErrorCode.internalError] when the answer
  /// has none that we know.
  final ErrorCode code;

  /// The code as the API wrote it. The login library has codes of its own, which
  /// are not in this app's catalog.
  final String? rawCode;

  /// With [ErrorCode.validationFailed]: the fields that are wrong.
  final List<FieldProblem> fields;

  /// With 5xx: leads to the backend's trace (OBS-FE-03c).
  final String? traceId;

  /// No answer came. What was sent may have arrived, or not.
  bool get hasNoAnswer => response == null;

  /// The API answered "no" (4xx). That is expected: it isn't reported, and
  /// trying again won't help.
  bool get isRefusal => (response?.statusCode ?? 0) ~/ 100 == 4;

  /// The API has too much to do (PROD-LOAD-04). It reports that itself.
  bool get isOverloaded => code == ErrorCode.overloaded;

  /// With [isOverloaded]: how long to wait before the next try.
  Duration get retryAfter => Duration(
    seconds: int.tryParse(response?.headers.value('retry-after') ?? '') ?? 10,
  );

  /// The thing doesn't exist, or this user may not know that it does.
  bool get isNotFound => response?.statusCode == 404;
}

/// Makes every failed call throw an [ApiError]. Added to the dio of the
/// generated client.
class ApiErrorInterceptor extends Interceptor {
  /// [report] gets the failures that nobody expects, for the error tracker
  /// (OBS-FE-03).
  ApiErrorInterceptor({required this.report});

  /// Called with every [ApiError] that isn't a refusal or an overload.
  final void Function(ApiError error) report;

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    // Cancelled on purpose: nothing went wrong.
    if (err.type == DioExceptionType.cancel) return handler.next(err);
    final error = ApiError.from(err);
    if (!error.isRefusal && !error.isOverloaded) report(error);
    handler.next(error);
  }
}
