import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/calls/call_repository.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';

/// A call that goes on, with its conversation when the phone knows it.
typedef RunningCall = ({Call call, Conversation? conversation});

/// A call that is over.
typedef PastCall = ({Conversation conversation, Message message, bool isMine});

/// The calls that go on and those that were.
class CallsState {
  /// Made from the calls and the chats.
  const CallsState({
    this.running = const [],
    this.past = const [],
    this.settings = const CallSettings(),
  });

  /// Calls that go on, without the own one.
  final List<RunningCall> running;

  /// The newest first.
  final List<PastCall> past;

  /// What is allowed.
  final CallSettings settings;

  /// Whether a call can be started there.
  bool canCall(Conversation conversation, {required bool video}) =>
      settings.callsEnabled &&
      (!video || settings.videoEnabled) &&
      (conversation.type == ConversationType.direct ||
          settings.groupCallsEnabled) &&
      conversation.canWrite;
}

/// The calls. The API has no history of its own: what was is read from the
/// messages of calls that are on the phone.
class CallsViewModel extends Notifier<CallsState> {
  @override
  CallsState build() {
    final calls = ref.watch(callProvider);
    final chat = ref.watch(chatProvider);
    final past = <String, PastCall>{};
    for (final conversation in chat.conversations) {
      for (final message in [
        ...?chat.histories[conversation.id]?.messages,
        ?conversation.lastMessage,
      ]) {
        if (message.call == null) continue;
        past[message.id] = (
          conversation: conversation,
          message: message,
          isMine: message.sender.userId == _userId,
        );
      }
    }
    return CallsState(
      running: [
        for (final call in calls.running.values)
          if (call.id != calls.session?.callId)
            (call: call, conversation: chat.conversation(call.conversationId)),
      ],
      past: past.values.toList()
        ..sort((a, b) => b.message.createdAt.compareTo(a.message.createdAt)),
      settings: calls.settings,
    );
  }

  String? get _userId => ref.read(callScopeProvider)?.split('/').last;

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
