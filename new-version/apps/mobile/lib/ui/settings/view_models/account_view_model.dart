import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/account/account_repository.dart';
import 'package:mobile/data/repositories/media/media_repository.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/shared/files/attachment_source.dart';
import 'package:mobile/shared/http/retry_failed_load.dart';

/// The own name and what others see.
class AccountState {
  /// The values to show in the form.
  const AccountState({
    required this.name,
    required this.email,
    this.handle,
    this.bio,
    this.pictureFileId,
  });

  /// The own picture.
  final String? pictureFileId;

  /// With another picture, or none.
  AccountState withPicture(String? id) => AccountState(
    name: name,
    email: email,
    handle: handle,
    bio: bio,
    pictureFileId: id,
  );

  /// The person's name.
  final String name;

  /// The address they sign in with.
  final String email;

  /// The short name in the organization.
  final String? handle;

  /// What they say about themselves.
  final String? bio;
}

/// The own account.
class AccountViewModel extends AsyncNotifier<AccountState> {
  @override
  Future<AccountState> build() async {
    // Read, not watched: saving the name loads the person again, and the form
    // must stay.
    final session = ref.read(sessionProvider);
    if (session is! SignedIn) throw StateError('Nobody is signed in');
    final profile = await ref.watch(accountRepositoryProvider).profile();
    return AccountState(
      name: session.me.name,
      email: session.me.email,
      handle: profile.handle,
      bio: profile.bio,
      pictureFileId: profile.pictureFileId,
    );
  }

  /// Chooses a picture and sets it; nothing happens when none was chosen.
  Future<void> changePicture(AttachmentSource source) async {
    final picked = await ref.read(mediaRepositoryProvider).pick(source);
    if (picked.isEmpty) return;
    final id = await ref
        .read(accountRepositoryProvider)
        .setPicture(picked.first);
    state = AsyncData(state.requireValue.withPicture(id));
  }

  /// Removes the own picture.
  Future<void> removePicture() async {
    await ref.read(accountRepositoryProvider).removePicture();
    state = AsyncData(state.requireValue.withPicture(null));
  }

  /// Saves what changed. Throws an `ApiError`, which the form shows.
  Future<void> save(String name, String bio) async {
    final before = state.requireValue;
    final account = ref.read(accountRepositoryProvider);
    final session = ref.read(sessionRepositoryProvider);
    if (bio != (before.bio ?? '')) await account.describe(bio);
    if (name != before.name) {
      await account.rename(name);
      await session.restore();
    }
    state = AsyncData(
      AccountState(
        name: name,
        email: before.email,
        handle: before.handle,
        bio: bio,
        pictureFileId: before.pictureFileId,
      ),
    );
  }
}

/// The view model of the account.
final accountViewModelProvider =
    AsyncNotifierProvider.autoDispose<AccountViewModel, AccountState>(
      AccountViewModel.new,
      retry: retryFailedLoad,
    );
