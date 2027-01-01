import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/calls/call_repository.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/repositories/organization/organization_repository.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';

/// A call that goes on, with its conversation when the phone knows it.
typedef RunningCall = ({Call call, Conversation? conversation});

/// The calls that go on, and what may be done with calls.
class CallsState {
  /// Made from the calls and the chats.
  const CallsState({
    this.running = const [],
    this.conversations = const {},
    this.isReadOnly = false,
    this.userId = '',
    this.settings = const CallSettings(),
  });

  /// Calls that go on, without the own one.
  final List<RunningCall> running;

  /// The conversations that the phone knows, by ID.
  final Map<String, Conversation> conversations;

  /// The plan of the organization has ended: no call can be started.
  final bool isReadOnly;

  /// Who is signed in.
  final String userId;

  /// What is allowed.
  final CallSettings settings;

  /// Whether a call can be started there.
  bool canCall(Conversation conversation, {required bool video}) =>
      !isReadOnly && offersCall(conversation, video: video);

  /// Whether the organization and the conversation allow it, whatever the plan
  /// says: then the button stands there, and says why it is off.
  bool offersCall(Conversation conversation, {required bool video}) =>
      settings.callsEnabled &&
      (!video || settings.videoEnabled) &&
      (conversation.type == ConversationType.direct ||
          settings.groupCallsEnabled) &&
      conversation.canWrite;
}

/// The calls.
class CallsViewModel extends Notifier<CallsState> {
  @override
  CallsState build() {
    final calls = ref.watch(callProvider);
    final chat = ref.watch(chatProvider);
    return CallsState(
      running: [
        for (final call in calls.running.values)
          if (call.id != calls.session?.callId)
            (call: call, conversation: chat.conversation(call.conversationId)),
      ],
      conversations: {for (final c in chat.conversations) c.id: c},
      isReadOnly: ref.watch(organizationProvider.select((o) => o.isReadOnly)),
      userId: ref.watch(callScopeProvider)?.split('/').last ?? '',
      settings: calls.settings,
    );
  }

  /// Starts a call.
  Future<void> call(Conversation conversation, {required bool video}) async =>
      ref.read(callRepositoryProvider)?.call(conversation, video: video);

  /// Gets into a call that goes on.
  Future<void> join(String callId) async =>
      ref.read(callRepositoryProvider)?.join(callId);

  /// Asks again which calls go on.
  Future<void> refresh() async => ref.read(callRepositoryProvider)?.refresh();
}

/// The view model of the calls.
final callsViewModelProvider = NotifierProvider<CallsViewModel, CallsState>(
  CallsViewModel.new,
);
