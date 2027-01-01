import 'dart:async';

import 'package:mobile/data/repositories/organization/organization_repository.dart';
import 'package:mobile/domain/models/organization_state.dart';

/// The state of the organization, set by the test.
class OrganizationRepositoryFake implements OrganizationRepository {
  final _changes = StreamController<OrganizationState>.broadcast(sync: true);
  OrganizationState _current = const OrganizationState();

  /// Says something new.
  void emit(OrganizationState state) {
    _current = state;
    _changes.add(state);
  }

  @override
  OrganizationState get current => _current;

  @override
  Stream<OrganizationState> get changes => _changes.stream;

  @override
  Future<void> load() async {}

  @override
  Future<void> dispose() => _changes.close();
}
