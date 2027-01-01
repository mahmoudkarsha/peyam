import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/repositories/chat/conversation_repository.dart';
import 'package:mobile/domain/models/chat.dart';

/// The people that the person saved.
class ContactsViewModel extends AsyncNotifier<List<Person>> {
  @override
  Future<List<Person>> build() async =>
      await ref.watch(conversationRepositoryProvider)?.contacts() ?? const [];

  /// Saves the person with this handle; false when there is none.
  Future<bool> add(String handle) async {
    final repository = ref.read(conversationRepositoryProvider)!;
    final person = await repository.findByHandle(handle);
    if (person == null) return false;
    await repository.addContact(person);
    ref.invalidateSelf();
    return true;
  }

  /// Forgets somebody.
  Future<void> remove(String userId) async {
    await ref.read(conversationRepositoryProvider)!.removeContact(userId);
    ref.invalidateSelf();
  }

  /// The direct conversation with them; its ID.
  Future<String> open(String userId) =>
      ref.read(conversationRepositoryProvider)!.openDirect(userId);
}

/// The view model of the contacts.
final contactsViewModelProvider =
    AsyncNotifierProvider.autoDispose<ContactsViewModel, List<Person>>(
      ContactsViewModel.new,
    );

/// Who of the contacts is online.
final onlineProvider = Provider<Set<String>>(
  (ref) => ref.watch(chatProvider).online,
);
