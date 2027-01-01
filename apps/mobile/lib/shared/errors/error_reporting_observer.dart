import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/shared/errors/api_error.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// Reports providers that failed to the error tracker (OBS-FE-06).
final class ErrorReportingObserver extends ProviderObserver {
  /// Used by `main()`.
  const ErrorReportingObserver();

  @override
  void providerDidFail(
    ProviderObserverContext context,
    Object error,
    StackTrace stackTrace,
  ) {
    // Failed calls are reported by the API client's interceptor.
    if (error is ApiError) return;
    Sentry.captureException(error, stackTrace: stackTrace);
  }
}
