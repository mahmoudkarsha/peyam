// Data models mirroring packages/shared (see docs/api/openapi.json and asyncapi.json).

String? _s(dynamic v) => v?.toString();
int _i(dynamic v) => v is int ? v : int.tryParse('${v ?? 0}') ?? 0;
DateTime? _d(dynamic v) => v == null ? null : DateTime.tryParse(v.toString())?.toLocal();

class OrgSettings {
  OrgSettings({
    required this.singleDevice,
    required this.maxUploadMB,
    required this.allowCalls,
    required this.allowVideo,
    this.allowGroupCalls = true,
    this.allowScreenShare = true,
    this.maxCallParticipants = 50,
    this.recordCalls = false,
    this.recordCallsChangedAt,
  });
  factory OrgSettings.fromJson(Map<String, dynamic> j) => OrgSettings(
        singleDevice: j['singleDevice'] == true,
        maxUploadMB: _i(j['maxUploadMB']),
        allowCalls: j['allowCalls'] != false,
        allowVideo: j['allowVideo'] != false,
        // Older servers omit the call settings: treat them as their defaults.
        allowGroupCalls: j['allowGroupCalls'] != false,
        allowScreenShare: j['allowScreenShare'] != false,
        maxCallParticipants: j['maxCallParticipants'] == null ? 50 : _i(j['maxCallParticipants']),
        recordCalls: j['recordCalls'] == true,
        recordCallsChangedAt: _s(j['recordCallsChangedAt']),
      );
  final bool singleDevice;
  final int maxUploadMB;
  final bool allowCalls;
  final bool allowVideo;
  final bool allowGroupCalls;
  final bool allowScreenShare;
  final int maxCallParticipants;

  /// Every call in the org is recorded (and so goes through the SFU).
  final bool recordCalls;
  final String? recordCallsChangedAt;
}

/// The org's call-recording notice the member has not acknowledged yet
/// (`me.active.recordingNotice`, the `org:recording-notice` event, or a `recording-notice` push).
class RecordingNotice {
  const RecordingNotice({required this.recordCalls, required this.changedAt});
  static RecordingNotice? fromJson(dynamic j) {
    if (j is! Map || j['changedAt'] == null) return null;
    return RecordingNotice(recordCalls: j['recordCalls'] == true || j['recordCalls'] == '1', changedAt: j['changedAt'].toString());
  }

  final bool recordCalls;

  /// ISO time as the server sent it (echoed back unchanged on acknowledge).
  final String changedAt;

  @override
  bool operator ==(Object other) => other is RecordingNotice && other.recordCalls == recordCalls && other.changedAt == changedAt;
  @override
  int get hashCode => Object.hash(recordCalls, changedAt);
}

class MemberProfile {
  MemberProfile({required this.userId, required this.name, this.image, this.handle, this.bio, this.role = 'member', this.email});
  factory MemberProfile.fromJson(Map<String, dynamic> j) => MemberProfile(
        userId: j['userId'].toString(),
        name: j['name']?.toString() ?? '',
        image: _s(j['image']),
        handle: _s(j['handle']),
        bio: _s(j['bio']),
        role: j['role']?.toString() ?? 'member',
        email: _s(j['email']),
      );
  final String userId;
  final String name;
  final String? image;
  final String? handle;
  final String? bio;
  final String role;
  final String? email;
}

class Membership {
  Membership({required this.orgId, required this.name, required this.role});
  factory Membership.fromJson(Map<String, dynamic> j) =>
      Membership(orgId: j['orgId'].toString(), name: j['name']?.toString() ?? '', role: j['role']?.toString() ?? 'member');
  final String orgId;
  final String name;
  final String role;
}

class ActiveOrg {
  ActiveOrg({
    required this.id,
    required this.name,
    required this.role,
    required this.settings,
    required this.profile,
    required this.isOrgAdmin,
    required this.canCreateGroups,
    this.isOwner = false,
    this.recordingNotice,
  });
  final String id;
  final String name;
  final String role;
  final OrgSettings settings;
  final MemberProfile profile;
  final bool isOrgAdmin;
  final bool canCreateGroups;
  final bool isOwner;
  final RecordingNotice? recordingNotice;
}

class Me {
  Me({required this.userId, required this.name, required this.email, this.image, required this.locale, required this.isPlatformAdmin, required this.memberships, this.active});

  factory Me.fromJson(Map<String, dynamic> j) {
    final u = j['user'] as Map<String, dynamic>;
    final a = j['active'] as Map<String, dynamic>?;
    final perms = (a?['permissions'] as Map<String, dynamic>?) ?? {};
    return Me(
      userId: u['id'].toString(),
      name: u['name']?.toString() ?? '',
      email: u['email']?.toString() ?? '',
      image: _s(u['image']),
      locale: u['locale']?.toString() ?? 'ku',
      isPlatformAdmin: u['isPlatformAdmin'] == true,
      memberships: ((j['memberships'] as List?) ?? []).map((m) => Membership.fromJson(m as Map<String, dynamic>)).toList(),
      active: a == null || a['org'] == null
          ? null
          : ActiveOrg(
              id: (a['org'] as Map)['id'].toString(),
              name: (a['org'] as Map)['name']?.toString() ?? '',
              role: a['role']?.toString() ?? 'member',
              settings: OrgSettings.fromJson(a['settings'] as Map<String, dynamic>),
              profile: MemberProfile.fromJson(a['profile'] as Map<String, dynamic>),
              isOrgAdmin: perms['isOrgAdmin'] == true,
              canCreateGroups: perms['canCreateGroups'] == true,
              isOwner: perms['isOwner'] == true,
              recordingNotice: RecordingNotice.fromJson(a['recordingNotice']),
            ),
    );
  }

  final String userId;
  final String name;
  final String email;
  final String? image;
  final String locale;
  final bool isPlatformAdmin;
  final List<Membership> memberships;
  final ActiveOrg? active;
}

class FileRef {
  FileRef({required this.fileId, required this.name, required this.mime, required this.size});
  factory FileRef.fromJson(Map<String, dynamic> j) =>
      FileRef(fileId: j['fileId'].toString(), name: j['name']?.toString() ?? '', mime: j['mime']?.toString() ?? '', size: _i(j['size']));
  final String fileId;
  final String name;
  final String mime;
  final int size;
}

/// Payload of a `call` message. It never links to a recording.
class CallSummary {
  const CallSummary({required this.callId, required this.mode, required this.video, required this.status, required this.durationSec, required this.recorded});
  static CallSummary? fromJson(dynamic j) {
    if (j is! Map) return null;
    return CallSummary(
      callId: j['callId']?.toString() ?? '',
      mode: j['mode']?.toString() ?? 'p2p',
      video: j['video'] == true,
      status: j['status']?.toString() ?? 'ended',
      durationSec: _i(j['durationSec']),
      recorded: j['recorded'] == true,
    );
  }

  final String callId;
  final String mode; // p2p | sfu
  final bool video;
  final String status; // missed | ended
  final int durationSec;
  final bool recorded;

  bool get missed => status == 'missed';
}

class ReplyRef {
  ReplyRef({required this.id, required this.senderId, required this.type, this.text});
  factory ReplyRef.fromJson(Map<String, dynamic> j) =>
      ReplyRef(id: j['id'].toString(), senderId: j['senderId'].toString(), type: j['type'].toString(), text: _s(j['text']));
  final String id;
  final String senderId;
  final String type;
  final String? text;
}

class Message {
  Message({
    required this.id,
    required this.uid,
    required this.conversationId,
    required this.seq,
    required this.senderId,
    required this.type,
    this.text,
    this.file,
    this.call,
    this.replyTo,
    required this.createdAt,
    required this.updatedAt,
    this.editedAt,
    this.deletedAt,
  });

  factory Message.fromJson(Map<String, dynamic> j) => Message(
        id: j['id'].toString(),
        uid: j['uid'].toString(),
        conversationId: j['conversationId'].toString(),
        seq: _i(j['seq']),
        senderId: j['senderId'].toString(),
        type: j['type'].toString(),
        text: _s(j['text']),
        file: j['file'] == null ? null : FileRef.fromJson(j['file'] as Map<String, dynamic>),
        call: CallSummary.fromJson(j['call']),
        replyTo: j['replyTo'] == null ? null : ReplyRef.fromJson(j['replyTo'] as Map<String, dynamic>),
        createdAt: _d(j['createdAt']) ?? DateTime.now(),
        updatedAt: _d(j['updatedAt']) ?? DateTime.now(),
        editedAt: _d(j['editedAt']),
        deletedAt: _d(j['deletedAt']),
      );

  final String id;
  final String uid;
  final String conversationId;
  final int seq;
  final String senderId;
  final String type;
  final String? text;
  final FileRef? file;

  /// Set only on `call` messages (the conversation's call log).
  final CallSummary? call;
  final ReplyRef? replyTo;
  final DateTime createdAt;
  final DateTime updatedAt;
  final DateTime? editedAt;
  final DateTime? deletedAt;

  bool get deleted => deletedAt != null;
}

class ConvMember {
  ConvMember({required this.userId, required this.role, required this.deliveredSeq, required this.readSeq});
  factory ConvMember.fromJson(Map<String, dynamic> j) => ConvMember(
      userId: j['userId'].toString(), role: j['role']?.toString() ?? 'member', deliveredSeq: _i(j['deliveredSeq']), readSeq: _i(j['readSeq']));
  final String userId;
  final String role;
  final int deliveredSeq;
  final int readSeq;

  ConvMember copyWith({int? deliveredSeq, int? readSeq, String? role}) =>
      ConvMember(userId: userId, role: role ?? this.role, deliveredSeq: deliveredSeq ?? this.deliveredSeq, readSeq: readSeq ?? this.readSeq);
}

class Conversation {
  Conversation({
    required this.id,
    required this.type,
    this.name,
    this.avatarFileId,
    required this.lastSeq,
    this.lastMessage,
    this.lastMessageAt,
    required this.myRole,
    required this.unreadCount,
    required this.members,
    required this.memberCount,
    required this.createdAt,
  });

  factory Conversation.fromJson(Map<String, dynamic> j) => Conversation(
        id: j['id'].toString(),
        type: j['type'].toString(),
        name: _s(j['name']),
        avatarFileId: _s(j['avatarFileId']),
        lastSeq: _i(j['lastSeq']),
        lastMessage: j['lastMessage'] == null ? null : Message.fromJson(j['lastMessage'] as Map<String, dynamic>),
        lastMessageAt: _d(j['lastMessageAt']),
        myRole: j['myRole']?.toString() ?? 'member',
        unreadCount: _i(j['unreadCount']),
        members: ((j['members'] as List?) ?? []).map((m) => ConvMember.fromJson(m as Map<String, dynamic>)).toList(),
        memberCount: _i(j['memberCount']),
        createdAt: _d(j['createdAt']) ?? DateTime.now(),
      );

  final String id;
  final String type; // direct | group | channel
  final String? name;
  final String? avatarFileId;
  final int lastSeq;
  final Message? lastMessage;
  final DateTime? lastMessageAt;
  final String myRole;
  final int unreadCount;
  final List<ConvMember> members;
  final int memberCount;
  final DateTime createdAt;

  bool get isDirect => type == 'direct';
  DateTime get sortTime => lastMessageAt ?? createdAt;

  String? peerId(String me) => isDirect ? members.where((m) => m.userId != me).map((m) => m.userId).firstOrNull : null;

  Conversation copyWith({
    int? lastSeq,
    Message? lastMessage,
    DateTime? lastMessageAt,
    int? unreadCount,
    List<ConvMember>? members,
  }) =>
      Conversation(
        id: id,
        type: type,
        name: name,
        avatarFileId: avatarFileId,
        lastSeq: lastSeq ?? this.lastSeq,
        lastMessage: lastMessage ?? this.lastMessage,
        lastMessageAt: lastMessageAt ?? this.lastMessageAt,
        myRole: myRole,
        unreadCount: unreadCount ?? this.unreadCount,
        members: members ?? this.members,
        memberCount: memberCount,
        createdAt: createdAt,
      );
}

class Presence {
  Presence({required this.userId, required this.online, this.lastSeen});
  factory Presence.fromJson(Map<String, dynamic> j) =>
      Presence(userId: j['userId'].toString(), online: j['online'] == true, lastSeen: _d(j['lastSeen']));
  final String userId;
  final bool online;
  final DateTime? lastSeen;
}

/// Optimistic message waiting for the server ack (or failed).
class OutboxItem {
  OutboxItem({required this.uid, required this.conversationId, required this.type, this.text, this.fileId, this.replyToId, this.failed = false, this.error});
  final String uid;
  final String conversationId;
  final String type;
  final String? text;
  final String? fileId;
  final String? replyToId;
  final bool failed;
  final String? error;

  Map<String, dynamic> toPayload() => {
        'uid': uid,
        'conversationId': conversationId,
        'type': type,
        if (text != null) 'text': text,
        if (fileId != null) 'fileId': fileId,
        if (replyToId != null) 'replyToId': replyToId,
      };

  OutboxItem markFailed(String? error) =>
      OutboxItem(uid: uid, conversationId: conversationId, type: type, text: text, fileId: fileId, replyToId: replyToId, failed: true, error: error);
  OutboxItem retrying() =>
      OutboxItem(uid: uid, conversationId: conversationId, type: type, text: text, fileId: fileId, replyToId: replyToId);
}

/// Local contact (stored on the device; verified by handle in the active org).
class Contact {
  Contact({required this.userId, required this.handle, required this.name});
  factory Contact.fromJson(Map<String, dynamic> j) =>
      Contact(userId: j['userId'].toString(), handle: j['handle']?.toString() ?? '', name: j['name']?.toString() ?? '');
  Map<String, dynamic> toJson() => {'userId': userId, 'handle': handle, 'name': name};
  final String userId;
  final String handle;
  final String name;
}

// ---------------------------------------------------------------------------
// Calls
// ---------------------------------------------------------------------------

/// Sent in the socket handshake (`auth.callProtocol`): this app speaks SFU calls and
/// P2P screen sharing. Mirrors CALL_PROTOCOL_VERSION in packages/shared.
const callProtocolVersion = 2;

class SfuJoinInfo {
  const SfuJoinInfo({required this.url, required this.token});
  final String url;
  final String token;
}

/// Ack of `call:start` / `call:join` and the body of `POST /api/calls/:id/join`.
class CallJoinResponse {
  const CallJoinResponse({required this.callId, required this.conversationId, required this.mode, required this.video, required this.recorded, this.sfu});
  factory CallJoinResponse.fromJson(Map<String, dynamic> j) {
    final sfu = j['sfu'];
    return CallJoinResponse(
      callId: j['callId']?.toString() ?? '',
      conversationId: j['conversationId']?.toString() ?? '',
      mode: j['mode']?.toString() == 'sfu' ? 'sfu' : 'p2p',
      video: j['video'] == true,
      recorded: j['recorded'] == true,
      sfu: sfu is Map && sfu['url'] != null && sfu['token'] != null ? SfuJoinInfo(url: sfu['url'].toString(), token: sfu['token'].toString()) : null,
    );
  }

  /// Empty for a p2p start: the call id then comes from `call:invite`.
  final String callId;
  final String conversationId;
  final String mode; // p2p | sfu
  final bool video;
  final bool recorded;
  final SfuJoinInfo? sfu;

  bool get isSfu => mode == 'sfu';
}

/// An SFU call running in one of my conversations (`GET /api/calls/active`, `call:started`):
/// drives the "Join" banner.
class ActiveCall {
  const ActiveCall({
    required this.callId,
    required this.conversationId,
    this.startedBy = '',
    this.video = false,
    this.recorded = false,
    this.participantIds = const [],
    this.screenSharerId,
  });
  factory ActiveCall.fromJson(Map<String, dynamic> j) => ActiveCall(
        callId: j['callId'].toString(),
        conversationId: j['conversationId'].toString(),
        startedBy: j['startedBy']?.toString() ?? '',
        video: j['video'] == true,
        recorded: j['recorded'] == true,
        participantIds: ((j['participantIds'] as List?) ?? const []).map((e) => e.toString()).toList(),
        screenSharerId: _s(j['screenSharerId']),
      );

  final String callId;
  final String conversationId;
  final String startedBy;
  final bool video;
  final bool recorded;
  final List<String> participantIds;
  final String? screenSharerId;

  ActiveCall copyWith({String? callId, bool? recorded, List<String>? participantIds, Object? screenSharerId = _keep}) => ActiveCall(
        callId: callId ?? this.callId,
        conversationId: conversationId,
        startedBy: startedBy,
        video: video,
        recorded: recorded ?? this.recorded,
        participantIds: participantIds ?? this.participantIds,
        screenSharerId: identical(screenSharerId, _keep) ? this.screenSharerId : screenSharerId as String?,
      );
}

const Object _keep = Object();
