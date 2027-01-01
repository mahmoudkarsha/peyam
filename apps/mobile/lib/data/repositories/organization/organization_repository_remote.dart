import 'dart:async';

import 'package:mobile/data/repositories/organization/organization_repository.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/live_connection.dart';
import 'package:mobile/domain/models/organization_state.dart';
import 'package:mobile/shared/errors/api_error.dart';
import 'package:sdk_api/sdk_api.dart' as api;

/// [OrganizationRepository] against the API.
class OrganizationRepositoryRemote implements OrganizationRepository {
  /// Only owners are told before the end.
  OrganizationRepositoryRemote({
    required this.isOwner,
    required this._settings,
    required this._subscriptions,
    required LiveConnection live,
    required Stream<SessionEvent> events,
  }) {
    _listening = [
      live.events.listen((event) {
        if (event.type == 'READY' ||
            event.type == 'ORGANIZATION_SETTINGS_CHANGED') {
          unawaited(load());
        }
      }),
      // A change was refused: the plan has ended since the last look.
      events.listen((event) {
        if (event == SessionEvent.subscriptionEnded) unawaited(load());
      }),
    ];
  }

  /// Whether the person owns the organization.
  final bool isOwner;

  final api.OrganizationSettingsApi _settings;
  final api.SubscriptionsApi _subscriptions;
  late final List<StreamSubscription<Object?>> _listening;
  final _changes = StreamController<OrganizationState>.broadcast(sync: true);
  OrganizationState _current = const OrganizationState();
  var _request = 0;

  @override
  OrganizationState get current => _current;

  @override
  Stream<OrganizationState> get changes => _changes.stream;

  @override
  Future<void> load() async {
    final request = ++_request;
    final bool isReadOnly;
    try {
      isReadOnly = (await _settings.getOrganizationSettings()).data!.isReadOnly;
    } on ApiError {
      // What was known stays.
      return;
    }
    DateTime? paidUntil;
    DateTime? readOnlyFrom;
    if (isOwner && !isReadOnly) {
      try {
        final plan = (await _subscriptions.getSubscription()).data!;
        if (plan.access == api.SubscriptionAccess.REMINDER) {
          paidUntil = plan.paidUntil;
          readOnlyFrom = plan.readOnlyFrom ?? plan.paidUntil;
        }
      } on ApiError {
        // Without the notice; the next look says more.
      }
    }
    if (request != _request || _changes.isClosed) return;
    _current = OrganizationState(
      isReadOnly: isReadOnly,
      paidUntil: paidUntil,
      readOnlyFrom: readOnlyFrom,
    );
    _changes.add(_current);
  }

  @override
  Future<void> dispose() async {
    for (final subscription in _listening) {
      await subscription.cancel();
    }
    await _changes.close();
  }
}
