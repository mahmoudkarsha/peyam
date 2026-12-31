import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shop/l10n/app_localizations.dart';
import 'package:shop/shared/errors/api_error.dart';
import 'package:shop/shared/lists/paged_list.dart';
import 'package:shop/shared/ui/theme/app_sizes.dart';

import 'error_box.dart';
import 'message_view.dart';

/// A list of rows from the API, with its loading, broken and empty states.
/// Pulling it down loads it again, and the next page loads when the user gets
/// near the end.
class PagedListView<T> extends StatefulWidget {
  /// The controller of [list] has [LoadsMore].
  const PagedListView({
    required this.list,
    required this.onRefresh,
    required this.onLoadMore,
    required this.row,
    required this.empty,
    super.key,
  });

  /// What the controller says: `ref.watch(ordersProvider)`.
  final AsyncValue<PagedList<T>> list;

  /// Loads the list again: `() => ref.refresh(ordersProvider.future)`.
  final Future<Object?> Function() onRefresh;

  /// Loads the next page: `ref.read(ordersProvider.notifier).loadMore`.
  final VoidCallback onLoadMore;

  /// Draws one row, usually a `ListTile`.
  final Widget Function(BuildContext context, T item) row;

  /// What is shown when there are no rows.
  final Widget empty;

  @override
  State<PagedListView<T>> createState() => _PagedListViewState<T>();
}

class _PagedListViewState<T> extends State<PagedListView<T>> {
  final _scroll = ScrollController();

  Future<void> _refresh() => widget.onRefresh().then(
    (_) {},
    onError: (_) {},
  ); // `list` has the error too

  @override
  void didUpdateWidget(PagedListView<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    final hasNewRows = oldWidget.list.isReloading && !widget.list.isLoading;
    if (!hasNewRows) return;
    // The rows of another filter: start at the top, as soon as they are drawn.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) _scroll.jumpTo(0);
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final list = widget.list;
    final rows = list.value;
    return RefreshIndicator.adaptive(
      onRefresh: _refresh,
      child: CustomScrollView(
        controller: _scroll,
        // A short list can be pulled down too.
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          if (rows == null)
            _fill(
              switch (list) {
                AsyncValue(error: ApiError(isOverloaded: true)) =>
                  MessageView.overloaded(context, onRetry: _refresh),
                AsyncValue(isLoading: true) => const LoadingView(),
                _ => MessageView.loadFailed(context, onRetry: _refresh),
              },
            )
          else ...[
            if (list.hasError && !list.isLoading)
              SliverToBoxAdapter(child: _outOfDate(context)),
            if (rows.items.isEmpty)
              _fill(widget.empty)
            else
              _rows(rows, isOld: list.isReloading),
          ],
        ],
      ),
    );
  }

  Widget _fill(Widget child) =>
      SliverFillRemaining(hasScrollBody: false, child: child);

  /// The rows, and under them the way to the next page. Faded while the rows of
  /// another filter are on their way.
  Widget _rows(PagedList<T> rows, {required bool isOld}) => SliverOpacity(
    opacity: isOld ? 0.5 : 1,
    sliver: SliverList.builder(
      itemCount: rows.items.length + (rows.nextCursor == null ? 0 : 1),
      itemBuilder: (context, index) => index < rows.items.length
          ? widget.row(context, rows.items[index])
          : _NextPage(
              key: ValueKey(rows.nextCursor),
              hasFailed: rows.moreFailed,
              onLoad: widget.onLoadMore,
            ),
    ),
  );

  Widget _outOfDate(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(Space.m),
      child: ErrorBox(
        AppLocalizations.of(context).listRefreshFailed,
        onRetry: _refresh,
      ),
    );
  }
}

/// The last row of a list that goes on. Flutter only builds it when the user
/// gets near it, and then it loads.
class _NextPage extends StatefulWidget {
  const _NextPage({required this.hasFailed, required this.onLoad, super.key});

  final bool hasFailed;
  final VoidCallback onLoad;

  @override
  State<_NextPage> createState() => _NextPageState();
}

class _NextPageState extends State<_NextPage> {
  @override
  void initState() {
    super.initState();
    // Never by itself after an error: it would try again and again.
    if (widget.hasFailed) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) widget.onLoad();
    });
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.hasFailed) return const LoadingView();
    return Padding(
      padding: const EdgeInsets.all(Space.m),
      child: ErrorBox(
        AppLocalizations.of(context).screenLoadFailed,
        onRetry: widget.onLoad,
      ),
    );
  }
}
