import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/shared/errors/api_error.dart';

import 'message_view.dart';

/// Shows data from a provider, with its loading, broken and "doesn't exist"
/// states (FLUTTER-SCREEN-05).
class AsyncView<T extends Object> extends StatelessWidget {
  /// For lists, use `PagedListView`.
  const AsyncView({
    required this.value,
    required this.onRetry,
    required this.builder,
    super.key,
  });

  /// What the provider says: `ref.watch(orderProvider(id))`.
  final AsyncValue<T> value;

  /// Loads it again: `() => ref.invalidate(orderProvider(id))`.
  final VoidCallback onRetry;

  /// Draws the data.
  final Widget Function(BuildContext context, T data) builder;

  @override
  Widget build(BuildContext context) => switch (value) {
    // First, so data that is there stays while it is loaded again.
    AsyncValue(value: final data?) => builder(context, data),
    // Before "loading": it is tried again in the background.
    AsyncValue(error: ApiError(isOverloaded: true)) => _message(
      MessageView.overloaded(context, onRetry: onRetry),
    ),
    AsyncValue(isLoading: true) => const LoadingView(),
    AsyncValue(error: ApiError(isNotFound: true)) => _message(
      MessageView.notFound(context),
    ),
    _ => _message(MessageView.loadFailed(context, onRetry: onRetry)),
  };

  /// Scrolls when large text doesn't fit.
  Widget _message(MessageView view) =>
      Center(child: SingleChildScrollView(child: view));
}
