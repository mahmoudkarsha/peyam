import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/calls/call_repository.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/ui/calls/view_models/call_view_model.dart';

import '../../testing/chats.dart';
import '../../testing/fakes/call_repository_fake.dart';
import '../../testing/fakes/chat_repository_fake.dart';
import '../../testing/fakes/session_repository_fake.dart';

void main() {
  /// Whether `user-1` may moderate a call that [startedBy] started.
  bool mayModerate({
    String startedBy = 'user-2',
    ConversationRole conversationRole = ConversationRole.member,
    OrganizationRole organizationRole = OrganizationRole.member,
    bool isGroup = true,
  }) {
    final me = Me(
      id: 'user-1',
      email: 'sara@example.com',
      name: 'Sara',
      activeOrganizationId: 'org-1',
      organizations: [
        Organization(id: 'org-1', name: 'One', role: organizationRole),
        // A role elsewhere gives nothing here.
        const Organization(
          id: 'org-2',
          name: 'Two',
          role: OrganizationRole.owner,
        ),
      ],
    );
    final calls = CallRepositoryFake()
      ..current = CallSnapshot(
        session: CallSession(
          phase: CallPhase.active,
          callId: 'call-1',
          conversationId: 'c2',
          title: 'Team',
          video: false,
          isGroup: isGroup,
          startedBy: startedBy,
        ),
      );
    final container = ProviderContainer(
      overrides: [
        sessionRepositoryProvider.overrideWithValue(
          SessionRepositoryFake(SignedIn(me)),
        ),
        callRepositoryProvider.overrideWithValue(calls),
        chatRepositoryProvider.overrideWithValue(
          ChatRepositoryFake(
            ChatSnapshot(
              conversations: [testGroup(role: conversationRole)],
              isLoaded: true,
            ),
          ),
        ),
      ],
    );
    addTearDown(container.dispose);
    return container.read(callViewModelProvider).canModerate;
  }

  test('the one who started the call may moderate it', () {
    expect(mayModerate(startedBy: 'user-1'), isTrue);
  });

  test('an admin of the group may, who did not start it', () {
    expect(mayModerate(conversationRole: ConversationRole.admin), isTrue);
  });

  test('an owner or admin of the organization may', () {
    expect(mayModerate(organizationRole: OrganizationRole.owner), isTrue);
    expect(mayModerate(organizationRole: OrganizationRole.admin), isTrue);
  });

  test('a plain member may not', () {
    expect(mayModerate(), isFalse);
  });

  test('nobody moderates a call between two', () {
    expect(mayModerate(startedBy: 'user-1', isGroup: false), isFalse);
  });
}
