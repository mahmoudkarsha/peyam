import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:shop/shared/errors/api_error.dart';

/// One answer of the API to "give me a list" (API-DES-04).
typedef ListPage<T> = ({List<T> items, String? nextCursor});

/// Loads the page that starts at [cursor], or the first one.
typedef LoadPage<T> = Future<ListPage<T>> Function(String? cursor);

/// The rows that a list has so far.
@immutable
class PagedList<T> {
  /// The pages up to now, put together.
  const PagedList({
    required this.items,
    this.nextCursor,
    this.isLoadingMore = false,
    this.moreFailed = false,
  });

  /// The rows, in the API's order.
  final List<T> items;

  /// Where the next page starts; null on the last one.
  final String? nextCursor;

  /// The next page is on its way.
  final bool isLoadingMore;

  /// The next page couldn't be loaded. It is only tried again when the user
  /// asks.
  final bool moreFailed;
}

/// For the controller of a list with pages. Its `build` returns [firstPage]:
///
/// ```dart
/// @override
/// Future<PagedList<Order>> build() {
///   // A new filter starts at the first page again.
///   final filter = ref.watch(orderFilterProvider);
///   final orders = ref.watch(orderRepositoryProvider);
///   return firstPage((cursor) => orders.list(filter, cursor: cursor));
/// }
/// ```
mixin LoadsMore<T> on AsyncNotifier<PagedList<T>> {
  late LoadPage<T> _load;

  /// Loads the first page, and remembers how for [loadMore].
  @protected
  Future<PagedList<T>> firstPage(LoadPage<T> load) async {
    _load = load;
    final (:items, :nextCursor) = await load(null);
    return PagedList(items: items, nextCursor: nextCursor);
  }

  /// Adds the next page. Does nothing when there is none, or when it is already
  /// loading.
  Future<void> loadMore() async {
    final list = state.value;
    if (list == null ||
        list.nextCursor == null ||
        list.isLoadingMore ||
        state.isLoading) {
      return;
    }
    final load = _load;
    state = AsyncData(
      PagedList(
        items: list.items,
        nextCursor: list.nextCursor,
        isLoadingMore: true,
      ),
    );

    PagedList<T> longer;
    try {
      final (:items, :nextCursor) = await load(list.nextCursor);
      longer = PagedList(
        items: [...list.items, ...items],
        nextCursor: nextCursor,
      );
    } on ApiError {
      longer = PagedList(
        items: list.items,
        nextCursor: list.nextCursor,
        moreFailed: true,
      );
    }
    // The filter changed or the list was refreshed meanwhile: these rows belong
    // to the old one.
    if (!ref.mounted || !identical(load, _load)) return;
    state = AsyncData(longer);
  }
}
