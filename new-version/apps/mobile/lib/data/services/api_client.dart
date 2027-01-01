import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/services/session_store.dart';
import 'package:mobile/shared/config/env.dart';
import 'package:mobile/shared/errors/api_error.dart';
import 'package:mobile/shared/i18n/locale_controller.dart';
import 'package:sdk_api/sdk_api.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// What the API said about the login, in an answer to any call.
enum SessionEvent {
  /// The login is over: signed out elsewhere, expired or removed.
  ended,

  /// The password is a temporary one.
  passwordChangeRequired,
}

/// Sends the session of this phone with every call, keeps the one that the API
/// hands out, and tells when the login is over.
///
/// Phones send their session in a header (Better Auth's `bearer` plugin).
class SessionInterceptor extends Interceptor {
  /// [origin] is sent with every call: the login refuses a request with a cookie
  /// that says no origin.
  SessionInterceptor({
    required this.store,
    required this.events,
    required this.origin,
    required this.language,
  });

  /// Where the token is kept.
  final SessionStore store;

  /// Where [SessionEvent]s go.
  final StreamController<SessionEvent> events;

  /// The API's own origin.
  final String origin;

  /// The app's language, for `Accept-Language`.
  final String Function() language;

  @override
  Future<void> onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    final token = await store.read();
    if (token != null) options.headers['authorization'] = 'Bearer $token';
    options.headers['origin'] = origin;
    // What the list of the own logins shows.
    options.headers['user-agent'] =
        'Mobile app (${defaultTargetPlatform.name})';
    options.headers['accept-language'] = language();
    handler.next(options);
  }

  @override
  Future<void> onResponse(
    Response<dynamic> response,
    ResponseInterceptorHandler handler,
  ) async {
    final token = response.headers.value('set-auth-token');
    if (token != null && token.isNotEmpty) await store.write(token);
    handler.next(response);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    final path = err.requestOptions.path;
    final body = err.response?.data;
    final code = body is Map ? body['code'] : null;
    final isSignIn =
        path.contains('/sign-in/') || path.contains('/two-factor/');
    final hadSession = err.requestOptions.headers['authorization'] != null;
    if (err.response?.statusCode == 401 && hadSession && !isSignIn) {
      events.add(SessionEvent.ended);
    } else if (code == 'PASSWORD_CHANGE_REQUIRED') {
      events.add(SessionEvent.passwordChangeRequired);
    }
    handler.next(err);
  }
}

/// The one dio of the app, with the generated client on it.
class ApiClient {
  /// [report] gets the failures that nobody expects (OBS-FE-03).
  ApiClient({
    required String baseUrl,
    required SessionStore store,
    required String Function() language,
    required void Function(ApiError error) report,
    HttpClientAdapter? adapter,
  }) : dio = Dio(
         BaseOptions(
           baseUrl: baseUrl,
           connectTimeout: const Duration(seconds: 15),
           receiveTimeout: const Duration(seconds: 30),
         ),
       ) {
    if (adapter != null) dio.httpClientAdapter = adapter;
    // An answer that can't be read fails after the interceptors: this makes it
    // an [ApiError] like every other failure.
    onUnreadableAnswer = (failure) {
      final error = ApiError.from(failure);
      report(error);
      return error;
    };
    sdk = SdkApi(
      dio: dio,
      interceptors: [
        SessionInterceptor(
          store: store,
          events: _events,
          origin: Uri.parse(baseUrl).origin,
          language: language,
        ),
        ApiErrorInterceptor(report: report),
      ],
    );
  }

  /// For what the contract doesn't have yet.
  final Dio dio;

  /// The generated client.
  late final SdkApi sdk;

  final _events = StreamController<SessionEvent>.broadcast(sync: true);

  /// What the API says about the login.
  Stream<SessionEvent> get sessionEvents => _events.stream;

  /// Closes the connections.
  void close() {
    unawaited(_events.close());
    dio.close();
  }
}

void _report(ApiError error) => unawaited(
  Sentry.captureException(
    error,
    stackTrace: error.stackTrace,
    withScope: (scope) => scope.setTag('trace_id', error.traceId ?? 'none'),
  ),
);

/// The client of the API.
final apiClientProvider = Provider<ApiClient>((ref) {
  final client = ApiClient(
    baseUrl: ref.watch(envProvider).apiUrl,
    store: ref.watch(sessionStoreProvider),
    language: () => ref.read(localeProvider).languageCode,
    report: _report,
  );
  ref.onDispose(client.close);
  return client;
});
