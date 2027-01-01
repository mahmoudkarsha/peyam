import 'package:mobile/domain/models/chat.dart';

/// How a call goes: between the two phones, or through the media server.
enum CallRoute {
  /// From one person to the other.
  direct,

  /// Groups, and every call that is recorded.
  mediaServer,
}

/// Why a call is over for this person (`CallEndReason` of the contract).
enum CallEndReason {
  /// Somebody hung up.
  ended,

  /// Somebody said no.
  rejected,

  /// Nobody answered.
  noAnswer,

  /// Taken on another device.
  answeredElsewhere,

  /// A connection was lost.
  failed,

  /// Somebody ended it for everybody.
  endedByModerator,

  /// This person was removed.
  removed,
}

/// A call that goes on, as the API tells of it.
class Call {
  /// Made by the call repository.
  const Call({
    required this.id,
    required this.conversationId,
    required this.route,
    required this.video,
    required this.recorded,
    required this.startedBy,
    this.conversationName,
    this.participants = const [],
    this.isRingingForMe = false,
    this.offer,
  });

  /// Its ID.
  final String id;

  /// Where it is.
  final String conversationId;

  /// The name of the group; missing between two people.
  final String? conversationName;

  /// How it goes.
  final CallRoute route;

  /// With camera.
  final bool video;

  /// It is recorded.
  final bool recorded;

  /// Who started it.
  final Person startedBy;

  /// Who is in it.
  final List<Person> participants;

  /// It waits for an answer of this person.
  final bool isRingingForMe;

  /// The offer of a direct call that rings.
  final String? offer;

  /// A copy with other people in it.
  Call copyWith({List<Person>? participants, bool? recorded}) => Call(
    id: id,
    conversationId: conversationId,
    conversationName: conversationName,
    route: route,
    video: video,
    recorded: recorded ?? this.recorded,
    startedBy: startedBy,
    participants: participants ?? this.participants,
    isRingingForMe: isRingingForMe,
    offer: offer,
  );
}

/// Where the own call is.
enum CallPhase {
  /// It is recorded, and the person hasn't been told yet: nothing is sent.
  notice,

  /// It rings here.
  ringingIn,

  /// It rings at the other one.
  ringingOut,

  /// On the way in.
  connecting,

  /// Talking.
  active,

  /// The connection is gone, and is being made again.
  reconnecting,
}

/// A picture that moves. Only the app's video view knows what is behind it.
typedef VideoFeed = Object;

/// One person in the own call.
class CallMember {
  /// Made by the call repository.
  const CallMember({
    required this.person,
    this.isSelf = false,
    this.isMicrophoneOn = true,
    this.isSharing = false,
    this.isSpeaking = false,
    this.camera,
    this.screen,
  });

  /// Who.
  final Person person;

  /// The person of this phone.
  final bool isSelf;

  /// They can be heard.
  final bool isMicrophoneOn;

  /// They share their screen.
  final bool isSharing;

  /// They talk now.
  final bool isSpeaking;

  /// Their camera.
  final VideoFeed? camera;

  /// Their screen.
  final VideoFeed? screen;
}

/// The call that this phone is in, or that rings here.
class CallSession {
  /// Made by the call repository.
  const CallSession({
    required this.phase,
    required this.conversationId,
    required this.title,
    required this.video,
    this.callId,
    this.pictureFileId,
    this.isGroup = false,
    this.route = CallRoute.direct,
    this.isRecorded = false,
    this.startedBy,
    this.members = const [],
    this.isMuted = false,
    this.isCameraOn = false,
    this.isSpeakerOn = false,
    this.isSharing = false,
    this.canShare = false,
    this.connectedAt,
  });

  /// Where it is.
  final CallPhase phase;

  /// Missing until the API gave one.
  final String? callId;

  /// Its conversation.
  final String conversationId;

  /// The other person, or the group.
  final String title;

  /// Their picture.
  final String? pictureFileId;

  /// A call of a group.
  final bool isGroup;

  /// How it goes.
  final CallRoute route;

  /// A video call.
  final bool video;

  /// It is recorded, or being recorded. Shown before joining and during it.
  final bool isRecorded;

  /// Who started it.
  final String? startedBy;

  /// Who is in it, the own person first.
  final List<CallMember> members;

  /// The own microphone is off.
  final bool isMuted;

  /// The own camera is on.
  final bool isCameraOn;

  /// The speaker is on.
  final bool isSpeakerOn;

  /// The own screen is shared.
  final bool isSharing;

  /// The other side can take a shared screen.
  final bool canShare;

  /// Since when people talk.
  final DateTime? connectedAt;

  /// A copy with other values.
  CallSession copyWith({
    CallPhase? phase,
    String? callId,
    String? title,
    String? pictureFileId,
    bool? isGroup,
    CallRoute? route,
    bool? video,
    bool? isRecorded,
    String? startedBy,
    List<CallMember>? members,
    bool? isMuted,
    bool? isCameraOn,
    bool? isSpeakerOn,
    bool? isSharing,
    bool? canShare,
    DateTime? connectedAt,
  }) => CallSession(
    phase: phase ?? this.phase,
    callId: callId ?? this.callId,
    conversationId: conversationId,
    title: title ?? this.title,
    pictureFileId: pictureFileId ?? this.pictureFileId,
    isGroup: isGroup ?? this.isGroup,
    route: route ?? this.route,
    video: video ?? this.video,
    isRecorded: isRecorded ?? this.isRecorded,
    startedBy: startedBy ?? this.startedBy,
    members: members ?? this.members,
    isMuted: isMuted ?? this.isMuted,
    isCameraOn: isCameraOn ?? this.isCameraOn,
    isSpeakerOn: isSpeakerOn ?? this.isSpeakerOn,
    isSharing: isSharing ?? this.isSharing,
    canShare: canShare ?? this.canShare,
    connectedAt: connectedAt ?? this.connectedAt,
  );
}

/// What the organization allows in calls.
class CallSettings {
  /// Everything is offered until the API says otherwise; it refuses anyway.
  const CallSettings({
    this.callsEnabled = true,
    this.videoEnabled = true,
    this.groupCallsEnabled = true,
    this.screenSharingEnabled = false,
  });

  /// Calls at all.
  final bool callsEnabled;

  /// With camera.
  final bool videoEnabled;

  /// In groups.
  final bool groupCallsEnabled;

  /// Sharing the screen.
  final bool screenSharingEnabled;
}

/// Everything about calls.
class CallSnapshot {
  /// Nothing at the start.
  const CallSnapshot({
    this.session,
    this.running = const {},
    this.settings = const CallSettings(),
  });

  /// The own call, if there is one.
  final CallSession? session;

  /// Calls that go on, by conversation.
  final Map<String, Call> running;

  /// What is allowed.
  final CallSettings settings;
}

/// Something to say once.
sealed class CallNotice {
  const CallNotice();
}

/// A call is over.
final class CallOver extends CallNotice {
  /// With why.
  const CallOver(this.reason);

  /// Why.
  final CallEndReason reason;
}

/// Starting, joining or doing something in a call didn't work.
final class CallProblem extends CallNotice {
  /// With what was thrown.
  const CallProblem(this.error);

  /// An `ApiError`, or a fault of the phone.
  final Object error;
}

/// The person didn't allow the microphone or the camera.
final class CallPermissionMissing extends CallNotice {
  /// Says which.
  const CallPermissionMissing({required this.isCamera});

  /// The camera; else the microphone.
  final bool isCamera;
}

/// What can be switched off for somebody else.
enum CallSource {
  /// Their voice.
  microphone,

  /// Their camera.
  camera,

  /// Their shared screen.
  screen,
}

/// A call that is over, as the API lists it.
class PastCall {
  /// Made by the call history.
  const PastCall({
    required this.id,
    required this.endedAt,
    required this.startedBy,
    required this.record,
    required this.conversationId,
    required this.type,
    this.name,
    this.otherMember,
  });

  /// The ID of its message.
  final String id;

  /// When it was over.
  final DateTime endedAt;

  /// Who started it.
  final Person startedBy;

  /// What it was.
  final CallRecord record;

  /// Where it was.
  final String conversationId;

  /// The kind of that conversation.
  final ConversationType type;

  /// The name of a group or channel.
  final String? name;

  /// The other one of a direct conversation.
  final Person? otherMember;

  /// Whom it was with; empty when that account is erased.
  String get title => name ?? otherMember?.name ?? '';
}

/// One page of the calls that are over, the newest first.
typedef PastCallPage = ({List<PastCall> items, String? nextCursor});
