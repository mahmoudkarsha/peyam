import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/calls/call_repository.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/session.dart';

/// The own call as the screen shows it.
class CallViewState {
  /// Made from the calls, the chats and the login.
  const CallViewState({
    this.session,
    this.isMinimised = false,
    this.canModerate = false,
    this.settings = const CallSettings(),
  });

  /// The call, if there is one.
  final CallSession? session;

  /// Only a bar above the app.
  final bool isMinimised;

  /// May mute and remove others and end the call for everybody.
  final bool canModerate;

  /// What the organization allows.
  final CallSettings settings;
}

/// The own call.
class CallViewModel extends Notifier<CallViewState> {
  var _minimised = false;

  @override
  CallViewState build() {
    // A new call fills the screen again.
    ref.listen(callProvider.select((calls) => calls.session == null), (
      _,
      none,
    ) {
      if (none) _minimised = false;
    });
    return _state();
  }

  CallViewState _state() {
    final calls = ref.watch(callProvider);
    final session = calls.session;
    return CallViewState(
      session: session,
      // A call that rings can't be hidden.
      isMinimised:
          _minimised &&
          session != null &&
          session.phase != CallPhase.ringingIn &&
          session.phase != CallPhase.notice,
      canModerate: session != null && _mayModerate(session),
      settings: calls.settings,
    );
  }

  /// Who started the call, an admin of the group, and an owner or admin of the
  /// organization (`docs/migration/contract-rules.md`).
  bool _mayModerate(CallSession call) {
    if (!call.isGroup) return false;
    final session = ref.watch(sessionProvider);
    if (session is! SignedIn) return false;
    final me = session.me;
    final isStaff = me.organizations.any(
      (o) =>
          o.id == me.activeOrganizationId && o.role != OrganizationRole.member,
    );
    final conversation = ref
        .watch(chatProvider)
        .conversation(call.conversationId);
    return isStaff ||
        call.startedBy == me.id ||
        conversation?.myRole == ConversationRole.admin;
  }

  CallRepository? get _calls => ref.read(callRepositoryProvider);

  /// Only a bar, or the whole screen.
  void setMinimised({required bool value}) {
    _minimised = value;
    state = CallViewState(
      session: state.session,
      isMinimised: value,
      canModerate: state.canModerate,
      settings: state.settings,
    );
  }

  /// Answers.
  Future<void> accept() async => _calls?.accept();

  /// Says no.
  Future<void> reject() async => _calls?.reject();

  /// Goes on to a recorded call.
  Future<void> confirmRecording() async => _calls?.confirmRecording();

  /// Leaves.
  Future<void> hangUp() async => _calls?.hangUp();

  /// Ends it for everybody.
  Future<void> endForAll() async => _calls?.endForAll();

  /// The own microphone.
  Future<void> toggleMicrophone() async => _calls?.toggleMicrophone();

  /// The own camera.
  Future<void> toggleCamera() async => _calls?.toggleCamera();

  /// Front or back.
  Future<void> switchCamera() async => _calls?.switchCamera();

  /// The speaker or the ear.
  Future<void> toggleSpeaker() async => _calls?.toggleSpeaker();

  /// Shares the screen, or stops.
  Future<void> toggleScreen() async => _calls?.toggleScreen();

  /// Switches something of somebody off.
  Future<void> mute(String userId, CallSource source) async =>
      _calls?.mute(userId, source);

  /// Removes somebody.
  Future<void> remove(String userId) async => _calls?.remove(userId);
}

/// The view model of the own call.
final callViewModelProvider = NotifierProvider<CallViewModel, CallViewState>(
  CallViewModel.new,
);

/// Endings and problems of calls, for a message at the bottom.
final callNoticeProvider = StreamProvider<CallNotice>(
  (ref) => ref.watch(callRepositoryProvider)?.notices ?? const Stream.empty(),
);
