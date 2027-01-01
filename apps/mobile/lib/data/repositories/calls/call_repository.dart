import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/calls/call_repository_remote.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/call_device.dart';
import 'package:mobile/data/services/call_media.dart';
import 'package:mobile/data/services/live_connection.dart';
import 'package:mobile/data/services/system_calls.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';

/// The calls: the own one and those that go on. What goes wrong is said as a
/// [CallNotice], so nothing here throws.
abstract interface class CallRepository {
  /// The state now.
  CallSnapshot get current;

  /// Every new state.
  Stream<CallSnapshot> get changes;

  /// Endings and problems, each once.
  Stream<CallNotice> get notices;

  /// Listens to the live connection, and asks which calls go on.
  Future<void> start();

  /// Asks again: the app came back, or a notification said so.
  Future<void> refresh();

  /// The app is on the screen, or not: a call that rings while it isn't is
  /// shown by the phone.
  void setInFront({required bool value});

  /// Starts a call in a conversation.
  Future<void> call(Conversation conversation, {required bool video});

  /// Gets into a call that goes on.
  Future<void> join(String callId);

  /// Answers the call that rings.
  Future<void> accept();

  /// Says no to it.
  Future<void> reject();

  /// The person read that it is recorded, and goes on.
  Future<void> confirmRecording();

  /// Leaves. A call between two ends for both.
  Future<void> hangUp();

  /// Ends it for everybody.
  Future<void> endForAll();

  /// Answered on the phone's own screen.
  Future<void> answerFromSystem(String callId);

  /// Rejected on the phone's own screen.
  Future<void> rejectFromSystem(String callId);

  /// The own microphone.
  Future<void> toggleMicrophone();

  /// The own camera.
  Future<void> toggleCamera();

  /// Front or back.
  Future<void> switchCamera();

  /// The speaker or the ear.
  Future<void> toggleSpeaker();

  /// Shares the screen, or stops.
  Future<void> toggleScreen();

  /// Switches something of somebody else off.
  Future<void> mute(String userId, CallSource source);

  /// Removes somebody from the call.
  Future<void> remove(String userId);

  /// Ends everything here. What is on the phone of calls is forgotten.
  Future<void> dispose();
}

/// Who is signed in, for the calls: set by the app's wiring. Null while nobody
/// is in an organization.
class CallScopeNotifier extends Notifier<String?> {
  @override
  String? build() => null;

  /// A person in an organization, as one text, or null.
  void set(String? userId) => state = userId;
}

/// The signed-in person and organization, as `organizationId/userId`.
final callScopeProvider = NotifierProvider<CallScopeNotifier, String?>(
  CallScopeNotifier.new,
);

/// The call repository of the current scope; null while there is none.
final callRepositoryProvider = Provider<CallRepository?>((ref) {
  final scope = ref.watch(callScopeProvider);
  if (scope == null) return null;
  final sdk = ref.watch(apiClientProvider).sdk;
  final repository = CallRepositoryRemote(
    userId: scope.split('/').last,
    calls: sdk.getCallsApi(),
    settings: sdk.getOrganizationSettingsApi(),
    live: ref.watch(liveConnectionProvider),
    media: ref.watch(callMediaProvider),
    device: ref.watch(callDeviceProvider),
    system: ref.watch(systemCallsProvider),
  );
  ref.onDispose(repository.dispose);
  return repository;
});

/// The state of the calls, for whoever shows something of it.
final callProvider = NotifierProvider<CallNotifier, CallSnapshot>(
  CallNotifier.new,
);

/// Follows the repository.
class CallNotifier extends Notifier<CallSnapshot> {
  @override
  CallSnapshot build() {
    final repository = ref.watch(callRepositoryProvider);
    if (repository == null) return const CallSnapshot();
    final subscription = repository.changes.listen((next) => state = next);
    ref.onDispose(subscription.cancel);
    return repository.current;
  }
}
