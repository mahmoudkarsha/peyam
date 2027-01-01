import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/calls/call_history_repository.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/shared/errors/api_error.dart';

/// What the list of past calls shows.
class CallHistoryState {
  /// Nothing loaded yet.
  const CallHistoryState({
    this.items = const [],
    this.nextCursor,
    this.missedOnly = false,
    this.isLoaded = false,
    this.isLoading = false,
    this.failed = false,
  });

  /// The newest first.
  final List<PastCall> items;

  /// For the page after [items]; null at the end.
  final String? nextCursor;

  /// Only the missed ones.
  final bool missedOnly;

  /// Whether the API has answered for this filter.
  final bool isLoaded;

  /// A request is on its way.
  final bool isLoading;

  /// The last request failed.
  final bool failed;

  /// A copy with other values.
  CallHistoryState copyWith({
    List<PastCall>? items,
    String? Function()? nextCursor,
    bool? isLoaded,
    bool? isLoading,
    bool? failed,
  }) => CallHistoryState(
    items: items ?? this.items,
    nextCursor: nextCursor == null ? this.nextCursor : nextCursor(),
    missedOnly: missedOnly,
    isLoaded: isLoaded ?? this.isLoaded,
    isLoading: isLoading ?? this.isLoading,
    failed: failed ?? this.failed,
  );
}

/// The calls that are over, page after page.
class CallHistoryViewModel extends Notifier<CallHistoryState> {
  /// Answers of an older request are dropped.
  var _request = 0;

  CallHistoryRepository? get _history =>
      ref.read(callHistoryRepositoryProvider);

  @override
  CallHistoryState build() {
    final repository = ref.watch(callHistoryRepositoryProvider);
    if (repository == null) return const CallHistoryState();
    final subscription = repository.changes.listen((_) => reload());
    ref.onDispose(subscription.cancel);
    scheduleMicrotask(_start);
    return const CallHistoryState(isLoading: true);
  }

  Future<void> _start() async {
    final kept = await _history?.kept() ?? const <PastCall>[];
    if (!ref.mounted) return;
    if (!state.isLoaded && !state.missedOnly) {
      state = state.copyWith(items: kept);
    }
    await reload();
  }

  /// Shows all, or only the missed ones.
  Future<void> filter({required bool missedOnly}) async {
    if (missedOnly == state.missedOnly) return;
    state = CallHistoryState(missedOnly: missedOnly, isLoading: true);
    await reload();
  }

  /// Loads the newest again, and as far as it was loaded.
  Future<void> reload() async {
    final repository = _history;
    if (repository == null) return;
    final request = ++_request;
    final wanted = state.isLoaded ? state.items.length : 0;
    state = state.copyWith(isLoading: true, failed: false);
    try {
      final items = <PastCall>[];
      String? cursor;
      do {
        final page = await repository.page(
          missedOnly: state.missedOnly,
          cursor: cursor,
        );
        if (!ref.mounted || request != _request) return;
        items.addAll(page.items);
        cursor = page.nextCursor;
      } while (cursor != null && items.length < wanted);
      state = state.copyWith(
        items: items,
        nextCursor: () => cursor,
        isLoaded: true,
        isLoading: false,
      );
    } on ApiError {
      if (!ref.mounted || request != _request) return;
      state = state.copyWith(isLoading: false, failed: true);
    }
  }

  /// The page after the last one.
  Future<void> loadMore() async {
    final repository = _history;
    final cursor = state.nextCursor;
    if (repository == null || cursor == null || state.isLoading) return;
    final request = ++_request;
    state = state.copyWith(isLoading: true, failed: false);
    try {
      final page = await repository.page(
        missedOnly: state.missedOnly,
        cursor: cursor,
      );
      if (!ref.mounted || request != _request) return;
      state = state.copyWith(
        items: [...state.items, ...page.items],
        nextCursor: () => page.nextCursor,
        isLoading: false,
      );
    } on ApiError {
      if (!ref.mounted || request != _request) return;
      state = state.copyWith(isLoading: false, failed: true);
    }
  }
}

/// The view model of the past calls.
final callHistoryViewModelProvider =
    NotifierProvider<CallHistoryViewModel, CallHistoryState>(
      CallHistoryViewModel.new,
    );
