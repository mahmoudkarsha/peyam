import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/account/account_repository.dart';
import 'package:mobile/domain/models/account.dart';

/// Where the person is signed in.
class LoginsViewModel extends AsyncNotifier<List<Login>> {
  @override
  Future<List<Login>> build() async {
    final logins = await ref.watch(accountRepositoryProvider).logins();
    // This phone first, then the last used.
    return logins..sort((a, b) {
      if (a.isThisDevice != b.isThisDevice) return a.isThisDevice ? -1 : 1;
      return b.lastUsedAt.compareTo(a.lastUsedAt);
    });
  }

  /// Ends one login. Throws an `ApiError`.
  Future<void> end(String id) async {
    await ref.read(accountRepositoryProvider).signOutLogin(id);
    ref.invalidateSelf();
  }

  /// Ends every login but this one. Throws an `ApiError`.
  Future<void> endOthers() async {
    await ref.read(accountRepositoryProvider).signOutOthers();
    ref.invalidateSelf();
  }
}

/// The view model of the logins.
final loginsViewModelProvider =
    AsyncNotifierProvider.autoDispose<LoginsViewModel, List<Login>>(
      LoginsViewModel.new,
    );
