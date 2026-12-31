import 'dart:math';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:mobile/shared/errors/api_error.dart';

final _random = Random();

/// For `ProviderScope(retry: …)`: loads again up to three times, within two
/// seconds, when the API didn't answer or broke. A refusal such as 404 is shown
/// at once. Without this, Riverpod tries everything ten times, and the user
/// waits for more than half a minute.
///
/// While the API is overloaded, the screen says so and loads again every 10 to
/// 15 seconds (PROD-LOAD-04). The random part keeps all phones from coming back
/// at the same moment.
Duration? retryFailedLoad(int retryCount, Object error) => switch (error) {
  ApiError(isOverloaded: true, :final retryAfter) =>
    retryAfter + Duration(milliseconds: _random.nextInt(5000)),
  ApiError(isRefusal: false) => ProviderContainer.defaultRetry(
    retryCount,
    error,
    maxRetries: 3,
  ),
  _ => null,
};
