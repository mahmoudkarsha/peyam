// Data models mirroring packages/shared (see docs/api/openapi.json and asyncapi.json).

String? _s(dynamic v) => v?.toString();
int _i(dynamic v) => v is int ? v : int.tryParse('${v ?? 0}') ?? 0;
DateTime? _d(dynamic v) => v == null ? null : DateTime.tryParse(v.toString())?.toLocal();

class OrgSettings {
  OrgSettings({required this.singleDevice, required this.maxUploadMB, required this.allowCalls, required this.allowVideo});
  factory OrgSettings.fromJson(Map<String, dynamic> j) => OrgSettings(
        singleDevice: j['singleDevice'] == true,
        maxUploadMB: _i(j['maxUploadMB']),
        allowCalls: j['allowCalls'] != false,
        allowVideo: j['allowVideo'] != false,
      );
  final bool singleDevice;
  final int maxUploadMB;
  final bool allowCalls;
  final bool allowVideo;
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
  ActiveOrg({required this.id, required this.name, required this.role, required this.settings, required this.profile, required this.isOrgAdmin, required this.canCreateGroups});
  final String id;
  final String name;
  final String role;
  final OrgSettings settings;
  final MemberProfile profile;
  final bool isOrgAdmin;
  final bool canCreateGroups;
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
