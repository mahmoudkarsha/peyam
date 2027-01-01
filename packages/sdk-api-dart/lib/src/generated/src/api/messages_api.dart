//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

// ignore: unused_import
import 'dart:convert';

import 'package:sdk_api/src/generated/src/deserialize.dart';
import 'package:dio/dio.dart';
import 'package:sdk_api/src/unreadable.dart';

import 'package:sdk_api/src/generated/src/model/change_list.dart';
import 'package:sdk_api/src/generated/src/model/conversation_receipt.dart';
import 'package:sdk_api/src/generated/src/model/message.dart';
import 'package:sdk_api/src/generated/src/model/message_changes.dart';
import 'package:sdk_api/src/generated/src/model/message_history.dart';
import 'package:sdk_api/src/generated/src/model/new_message.dart';
import 'package:sdk_api/src/generated/src/model/problem.dart';
import 'package:sdk_api/src/generated/src/model/receipt.dart';

class MessagesApi {
  final Dio _dio;

  const MessagesApi(this._dio);

  /// Delete a message
  /// For everybody: your own, or any as an admin of a group or channel. Its number stays. Doing it again changes nothing. Needs &#x60;message:create&#x60; (every member).
  ///
  /// Parameters:
  /// * [messageId]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future]
  /// Throws [DioException] if API call or serialization fails
  Future<Response<void>> deleteMessage({
    required String messageId,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/v1/messages/{messageId}'.replaceAll(
      '{'
      r'messageId'
      '}',
      Uri.encodeComponent(messageId.toString()),
    );
    final _options = Options(
      method: r'DELETE',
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

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    return _response;
  }

  /// List what changed since
  /// Everything that an app missed in all your conversations: new, edited and deleted messages, and new, changed and removed conversations. The first cursor is &#x60;changesCursor&#x60; of &#x60;listConversations&#x60;. One older than 7 days is refused: load the conversations again. Needs &#x60;message:read&#x60; (every member).
  ///
  /// Parameters:
  /// * [cursor] - `changesCursor` of `listConversations`, or `nextCursor` of the answer before.
  /// * [limit] - How many to return.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ChangeList] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ChangeList>> listChanges({
    required String cursor,
    int? limit = 20,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/v1/changes';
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
      r'cursor': cursor,
    };

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      queryParameters: _queryParameters,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    ChangeList? _responseData;

    try {
      final rawData = _response.data;
      _responseData = rawData == null
          ? null
          : deserialize<ChangeList, ChangeList>(
              rawData,
              'ChangeList',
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

    return Response<ChangeList>(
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

  /// List messages by number
  /// The newest ones, or those next to a number. It has no &#x60;cursor&#x60;: messages are numbered without gaps, so an app knows from the numbers what it lacks, also between two parts that it has. Who joined later sees only what came after. Needs &#x60;message:read&#x60; (every member).
  ///
  /// Parameters:
  /// * [conversationId]
  /// * [limit] - How many to return.
  /// * [beforeNumber] - Only messages with a lower number, those next to it.
  /// * [afterNumber] - Only messages with a higher number, those next to it. With `beforeNumber` too: between both, from the lower end.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [MessageHistory] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<MessageHistory>> listMessages({
    required String conversationId,
    int? limit = 20,
    int? beforeNumber,
    int? afterNumber,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/v1/conversations/{conversationId}/messages'.replaceAll(
      '{'
      r'conversationId'
      '}',
      Uri.encodeComponent(conversationId.toString()),
    );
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
      if (beforeNumber != null) r'beforeNumber': beforeNumber,
      if (afterNumber != null) r'afterNumber': afterNumber,
    };

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      queryParameters: _queryParameters,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    MessageHistory? _responseData;

    try {
      final rawData = _response.data;
      _responseData = rawData == null
          ? null
          : deserialize<MessageHistory, MessageHistory>(
              rawData,
              'MessageHistory',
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

    return Response<MessageHistory>(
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

  /// Send a message
  /// The same as &#x60;MESSAGE_SEND&#x60; of the live connection, for an app without one. Sent again with the same &#x60;clientMessageId&#x60;, nothing is made, and the answer is the stored message. Needs &#x60;message:create&#x60; (every member).
  ///
  /// Parameters:
  /// * [conversationId]
  /// * [newMessage]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [Message] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<Message>> sendMessage({
    required String conversationId,
    required NewMessage newMessage,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/v1/conversations/{conversationId}/messages'.replaceAll(
      '{'
      r'conversationId'
      '}',
      Uri.encodeComponent(conversationId.toString()),
    );
    final _options = Options(
      method: r'POST',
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
      contentType: 'application/json',
      validateStatus: validateStatus,
    );

    dynamic _bodyData;

    try {
      _bodyData = jsonEncode(newMessage);
    } catch (error, stackTrace) {
      throw unreadableAnswer(
        requestOptions: _options.compose(_dio.options, _path),
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    final _response = await _dio.request<Object>(
      _path,
      data: _bodyData,
      options: _options,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    Message? _responseData;

    try {
      final rawData = _response.data;
      _responseData = rawData == null
          ? null
          : deserialize<Message, Message>(rawData, 'Message', growable: true);
    } catch (error, stackTrace) {
      throw unreadableAnswer(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<Message>(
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

  /// Edit a message
  /// Changes the text of your own message. Needs &#x60;message:create&#x60; (every member).
  ///
  /// Parameters:
  /// * [messageId]
  /// * [messageChanges]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [Message] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<Message>> updateMessage({
    required String messageId,
    required MessageChanges messageChanges,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/v1/messages/{messageId}'.replaceAll(
      '{'
      r'messageId'
      '}',
      Uri.encodeComponent(messageId.toString()),
    );
    final _options = Options(
      method: r'PATCH',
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
      contentType: 'application/merge-patch+json',
      validateStatus: validateStatus,
    );

    dynamic _bodyData;

    try {
      _bodyData = jsonEncode(messageChanges);
    } catch (error, stackTrace) {
      throw unreadableAnswer(
        requestOptions: _options.compose(_dio.options, _path),
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    final _response = await _dio.request<Object>(
      _path,
      data: _bodyData,
      options: _options,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    Message? _responseData;

    try {
      final rawData = _response.data;
      _responseData = rawData == null
          ? null
          : deserialize<Message, Message>(rawData, 'Message', growable: true);
    } catch (error, stackTrace) {
      throw unreadableAnswer(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<Message>(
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

  /// Say what was delivered and read
  /// The same as &#x60;RECEIPT_SEND&#x60; of the live connection, for a phone that a notification woke. A lower number than before changes nothing. Needs &#x60;message:read&#x60; (every member).
  ///
  /// Parameters:
  /// * [conversationId]
  /// * [receipt]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ConversationReceipt] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ConversationReceipt>> updateReceipt({
    required String conversationId,
    required Receipt receipt,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/v1/conversations/{conversationId}/receipt'.replaceAll(
      '{'
      r'conversationId'
      '}',
      Uri.encodeComponent(conversationId.toString()),
    );
    final _options = Options(
      method: r'PUT',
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
      contentType: 'application/json',
      validateStatus: validateStatus,
    );

    dynamic _bodyData;

    try {
      _bodyData = jsonEncode(receipt);
    } catch (error, stackTrace) {
      throw unreadableAnswer(
        requestOptions: _options.compose(_dio.options, _path),
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    final _response = await _dio.request<Object>(
      _path,
      data: _bodyData,
      options: _options,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    ConversationReceipt? _responseData;

    try {
      final rawData = _response.data;
      _responseData = rawData == null
          ? null
          : deserialize<ConversationReceipt, ConversationReceipt>(
              rawData,
              'ConversationReceipt',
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

    return Response<ConversationReceipt>(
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
