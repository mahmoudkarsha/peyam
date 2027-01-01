import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/session.dart';

/// Chooses one of several organizations.
class OrganizationChooserViewModel extends Notifier<Me?> {
  @override
  Me? build() => switch (ref.watch(sessionProvider)) {
    SignedIn(:final me) => me,
    _ => null,
  };

  /// Throws an `ApiError`.
  Future<void> choose(String id) =>
      ref.read(sessionRepositoryProvider).chooseOrganization(id);

  /// Asks again whether there is an organization now.
  Future<void> refresh() => ref.read(sessionRepositoryProvider).restore();

  /// Leaves.
  Future<void> signOut() => ref.read(sessionRepositoryProvider).signOut();
}

/// The view model of the chooser.
final organizationChooserViewModelProvider =
    NotifierProvider.autoDispose<OrganizationChooserViewModel, Me?>(
      OrganizationChooserViewModel.new,
    );

/// Why the server ended what the person was in, when it said it.
final membershipEndedProvider = Provider<bool>((ref) {
  ref.watch(sessionProvider);
  return ref.watch(sessionRepositoryProvider).endReason == 'MEMBERSHIP_ENDED';
});
