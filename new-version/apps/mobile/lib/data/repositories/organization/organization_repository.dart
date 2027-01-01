import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/organization/organization_repository_remote.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/live_connection.dart';
import 'package:mobile/domain/models/organization_state.dart';

/// What the API says about the plan of the organization. Nothing is kept on the
/// phone, and the API refuses what isn't allowed in any case.
abstract interface class OrganizationRepository {
  /// The state now.
  OrganizationState get current;

  /// Every new state.
  Stream<OrganizationState> get changes;

  /// Asks again: the date decides, and nothing says when it has passed.
  Future<void> load();

  /// Stops listening.
  Future<void> dispose();
}

/// Whose organization: the ID, and whether the person owns it.
typedef OrganizationScope = ({String organizationId, bool isOwner});

/// Holds the scope; the app's wiring sets it from the session.
class OrganizationScopeNotifier extends Notifier<OrganizationScope?> {
  @override
  OrganizationScope? build() => null;

  /// Null while nobody is signed in to an organization.
  void set(OrganizationScope? scope) => state = scope;
}

/// The scope of [organizationRepositoryProvider].
final organizationScopeProvider =
    NotifierProvider<OrganizationScopeNotifier, OrganizationScope?>(
      OrganizationScopeNotifier.new,
    );

/// The repository of the current organization; null while there is none.
final organizationRepositoryProvider = Provider<OrganizationRepository?>((ref) {
  final scope = ref.watch(organizationScopeProvider);
  if (scope == null) return null;
  final client = ref.watch(apiClientProvider);
  final repository = OrganizationRepositoryRemote(
    isOwner: scope.isOwner,
    settings: client.sdk.getOrganizationSettingsApi(),
    subscriptions: client.sdk.getSubscriptionsApi(),
    live: ref.watch(liveConnectionProvider),
    events: client.sessionEvents,
  );
  ref.onDispose(repository.dispose);
  unawaited(repository.load());
  return repository;
});

/// The state of the organization, for whoever shows something of it.
final organizationProvider =
    NotifierProvider<OrganizationNotifier, OrganizationState>(
      OrganizationNotifier.new,
    );

/// Follows the repository.
class OrganizationNotifier extends Notifier<OrganizationState> {
  @override
  OrganizationState build() {
    final repository = ref.watch(organizationRepositoryProvider);
    if (repository == null) return const OrganizationState();
    final subscription = repository.changes.listen((next) => state = next);
    ref.onDispose(subscription.cancel);
    return repository.current;
  }
}
