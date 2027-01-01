//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

// ignore: unused_import
import 'dart:convert';

import 'package:sdk_api/src/generated/src/deserialize.dart';
import 'package:dio/dio.dart';
import 'package:sdk_api/src/unreadable.dart';

import 'package:sdk_api/src/generated/src/model/audit_log_entry_list.dart';
import 'package:sdk_api/src/generated/src/model/problem.dart';

class AuditLogApi {
  final Dio _dio;

  const AuditLogApi(this._dio);

  /// List the audit log
  /// Needs &#x60;auditLog:read&#x60;. The newest first.
  ///
  /// Parameters:
  /// * [limit] - How many to return.
  /// * [cursor] - `nextCursor` of the page before.
  /// * [action] - One action, such as `organization.deleted`, or only the thing before the dot: `organization` finds everything that happened to the organization. Anything else finds nothing.
  /// * [actorId]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AuditLogEntryList] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AuditLogEntryList>> listAuditLogEntries({
    int? limit = 20,
    String? cursor,
    String? action,
    String? actorId,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/v1/audit-log-entries';
    final _options = Options(
      method: r'GET',
      headers: <String, dynamic>{...?headers},
      extra: <String, dynamic>{
        'secure': <Map<String, String>>[
          {
            'type': 'apiKey',
            'name': 'session',
            'keyName': 'better-auth.session_token',
            'where': '',
          },
          {'type': 'http', 'scheme': 'bearer', 'name': 'bearer'},
        ],
        ...?extra,
      },
      validateStatus: validateStatus,
    );

    final _queryParameters = <String, dynamic>{
      if (limit != null) r'limit': limit,
      if (cursor != null) r'cursor': cursor,
      if (action != null) r'action': action,
      if (actorId != null) r'actorId': actorId,
    };

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      queryParameters: _queryParameters,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    AuditLogEntryList? _responseData;

    try {
      final rawData = _response.data;
      _responseData = rawData == null
          ? null
          : deserialize<AuditLogEntryList, AuditLogEntryList>(
              rawData,
              'AuditLogEntryList',
              growable: true,
            );
    } catch (error, stackTrace) {
      throw unreadableAnswer(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AuditLogEntryList>(
      data: _responseData,
      headers: _response.headers,
      isRedirect: _response.isRedirect,
      requestOptions: _response.requestOptions,
      redirects: _response.redirects,
      statusCode: _response.statusCode,
      statusMessage: _response.statusMessage,
      extra: _response.extra,
    );
  }
}
