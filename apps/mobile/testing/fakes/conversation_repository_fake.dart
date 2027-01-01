import 'package:mobile/data/repositories/chat/conversation_repository.dart';
import 'package:mobile/domain/models/chat.dart';

/// Conversations and contacts in memory.
class ConversationRepositoryFake implements ConversationRepository {
  /// What was called, in order.
  final calls = <String>[];

  /// Thrown by the next calls, when set.
  Exception? failure;

  /// The saved people.
  final saved = <Person>[];

  /// What [members] answers.
  List<ConversationMember> people = [];

  /// Who can be found by handle.
  final handles = <String, Person>{};

  Future<void> _call(String call) async {
    calls.add(call);
    if (failure case final failure?) throw failure;
  }

  @override
  Future<String> openDirect(String userId) async {
    await _call('direct $userId');
    return 'c1';
  }

  @override
  Future<String> create({
    required ConversationType type,
    required String name,
    required List<String> userIds,
  }) async {
    await _call('create ${type.name} $name ${userIds.join(',')}');
    return 'c2';
  }

  @override
  Future<void> rename(String conversationId, String name) =>
      _call('rename $name');

  @override
  Future<void> setPicture(String conversationId, Attachment picture) =>
      _call('picture ${picture.name}');

  @override
  Future<void> removePicture(String conversationId) => _call('noPicture');

  @override
  Future<String> export(Conversation conversation) async {
    await _call('export ${conversation.id}');
    return '{"messages": []}';
  }

  @override
  Future<List<ConversationMember>> members(String conversationId) async {
    await _call('members $conversationId');
    return people;
  }

  /// What [profile] answers.
  final profiles = <String, MemberProfile>{};

  @override
  Future<MemberProfile?> profile(String userId) async => profiles[userId];

  @override
  Future<void> addMembers(String conversationId, List<String> userIds) =>
      _call('add ${userIds.join(',')}');

  @override
  Future<void> removeMember(String conversationId, String userId) =>
      _call('removeMember $userId');

  @override
  Future<void> setRole(
    String conversationId,
    String userId,
    ConversationRole role,
  ) => _call('role $userId ${role.name}');

  @override
  Future<void> leave(String conversationId) => _call('leave $conversationId');

  @override
  Future<void> delete(String conversationId) => _call('delete $conversationId');

  @override
  Future<Person?> findByHandle(String handle) async {
    await _call('find $handle');
    return handles[handle.replaceFirst('@', '')];
  }

  @override
  Future<List<Person>> contacts() async => [...saved];

  @override
  Future<void> addContact(Person person) async {
    await _call('contact ${person.userId}');
    saved.add(person);
  }

  @override
  Future<void> removeContact(String userId) async {
    await _call('forget $userId');
    saved.removeWhere((p) => p.userId == userId);
  }
}
