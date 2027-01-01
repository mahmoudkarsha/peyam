import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/repositories/chat/conversation_repository.dart';
import 'package:mobile/domain/models/chat.dart';

/// Who can be chosen, and who is.
class PeopleState {
  /// The contacts and the people of direct conversations.
  const PeopleState({this.people = const [], this.chosen = const {}});

  /// Who can be chosen.
  final List<Person> people;

  /// The IDs of the chosen ones.
  final Set<String> chosen;

  /// A copy.
  PeopleState copyWith({List<Person>? people, Set<String>? chosen}) =>
      PeopleState(people: people ?? this.people, chosen: chosen ?? this.chosen);
}

/// Chooses people for a new group, or to add to one.
class PeopleViewModel extends AsyncNotifier<PeopleState> {
  @override
  Future<PeopleState> build() async {
    final repository = ref.watch(conversationRepositoryProvider)!;
    final people = <String, Person>{
      for (final other
          in ref
              .read(chatProvider)
              .conversations
              .map((c) => c.otherMember)
              .nonNulls)
        other.userId: other,
      for (final person in await repository.contacts()) person.userId: person,
    };
    return PeopleState(
      people: people.values.toList()
        ..sort((a, b) => a.name.toLowerCase().compareTo(b.name.toLowerCase())),
    );
  }

  /// Chooses somebody, or not any more.
  void toggle(String userId) {
    final now = state.requireValue;
    state = AsyncData(
      now.copyWith(
        chosen: now.chosen.contains(userId)
            ? ({...now.chosen}..remove(userId))
            : {...now.chosen, userId},
      ),
    );
  }

  /// Chooses the person with this handle; false when there is none.
  Future<bool> addByHandle(String handle) async {
    final person = await ref
        .read(conversationRepositoryProvider)!
        .findByHandle(handle);
    if (person == null) return false;
    final now = state.requireValue;
    state = AsyncData(
      now.copyWith(
        people: [
          person,
          for (final p in now.people)
            if (p.userId != person.userId) p,
        ],
        chosen: {...now.chosen, person.userId},
      ),
    );
    return true;
  }

  /// Makes the group or channel; its ID. Throws an `ApiError`.
  Future<String> create(ConversationType type, String name) => ref
      .read(conversationRepositoryProvider)!
      .create(
        type: type,
        name: name,
        userIds: state.requireValue.chosen.toList(),
      );

  /// Adds the chosen ones. Throws an `ApiError`.
  Future<void> addTo(String conversationId) => ref
      .read(conversationRepositoryProvider)!
      .addMembers(conversationId, state.requireValue.chosen.toList());
}

/// The view model of the people chooser.
final peopleViewModelProvider =
    AsyncNotifierProvider.autoDispose<PeopleViewModel, PeopleState>(
      PeopleViewModel.new,
    );
