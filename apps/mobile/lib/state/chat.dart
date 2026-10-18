import 'dart:async';
import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../core/api.dart';
import '../core/models.dart';
import '../core/socket.dart';
import 'session.dart';

const _page = 50;

class ConvMessages {
  const ConvMessages({this.items = const [], this.hasMore = true, this.loading = false, this.loaded = false});
  final List<Message> items;
  final bool hasMore;
  final bool loading;
  final bool loaded;
  ConvMessages copyWith({List<Message>? items, bool? hasMore, bool? loading, bool? loaded}) => ConvMessages(
        items: items ?? this.items,
        hasMore: hasMore ?? this.hasMore,
        loading: loading ?? this.loading,
        loaded: loaded ?? this.loaded,
      );
}

class ChatState {
  const ChatState({
    this.connected = false,
    this.conversations = const {},
    this.messages = const {},
    this.outbox = const {},
    this.typing = const {},
    this.presence = const {},
    this.members = const {},
    this.contacts = const [],
    this.activeId,
  });

  final bool connected;
  final Map<String, Conversation> conversations;
  final Map<String, ConvMessages> messages;
  final Map<String, List<OutboxItem>> outbox;
  final Map<String, Map<String, DateTime>> typing; // conv -> user -> expiry
  final Map<String, Presence> presence;
  final Map<String, MemberProfile> members;
  final List<Contact> contacts;
  final String? activeId;

  List<Conversation> get sorted => conversations.values.toList()..sort((a, b) => b.sortTime.compareTo(a.sortTime));
  int get totalUnread => conversations.values.fold(0, (a, c) => a + c.unreadCount);

  ChatState copyWith({
    bool? connected,
    Map<String, Conversation>? conversations,
    Map<String, ConvMessages>? messages,
    Map<String, List<OutboxItem>>? outbox,
    Map<String, Map<String, DateTime>>? typing,
    Map<String, Presence>? presence,
    Map<String, MemberProfile>? members,
    List<Contact>? contacts,
    String? activeId,
    bool clearActive = false,
  }) =>
      ChatState(
        connected: connected ?? this.connected,
        conversations: conversations ?? this.conversations,
        messages: messages ?? this.messages,
        outbox: outbox ?? this.outbox,
        typing: typing ?? this.typing,
        presence: presence ?? this.presence,
        members: members ?? this.members,
        contacts: contacts ?? this.contacts,
        activeId: clearActive ? null : (activeId ?? this.activeId),
      );
}

/// Realtime chat store (port of the web app's `stores/chat.ts`). The server is the
/// source of truth; this holds the in-memory view plus the optimistic outbox.
class ChatController extends Notifier<ChatState> {
  ChatSocket? _socket;
  Timer? _typingSweep;
  final Set<String> _lookupQueue = {};
  Timer? _lookupTimer;
  final _uuid = const Uuid();

  /// Hooks used by the calls controller.
  final callEvents = StreamController<(String event, Map<String, dynamic> data)>.broadcast();

  /// UI events: incoming message (for sounds/notifications), poke, force-logout.
  final uiEvents = StreamController<(String event, Map<String, dynamic> data)>.broadcast();

  @override
  ChatState build() {
    final session = ref.watch(sessionProvider.select((s) => (s.me?.userId, s.me?.active?.id, s.status)));
    ref.onDispose(_teardown);
    if (session.$3 == SessionStatus.authenticated && session.$1 != null && session.$2 != null) {
      scheduleMicrotask(() => _start(session.$1!, session.$2!));
    }
    return const ChatState();
  }

  Api get _api => ref.read(sessionProvider).api!;
  String get me => ref.read(sessionProvider).me!.userId;
  String get _orgId => ref.read(sessionProvider).me!.active!.id;
  ChatSocket? get socket => _socket;

  Future<void> _start(String userId, String orgId) async {
    await _loadContacts();
    unawaited(loadConversations().catchError((_) {}));
    final token = await ref.read(configProvider).readToken();
    if (token == null) return;
    final s = ChatSocket(_api.baseUrl, token);
    _socket = s;
    s.on('connect', (_) {
      state = state.copyWith(connected: true);
      unawaited(_syncAfterReconnect());
    });
    s.on('disconnect', (_) => state = state.copyWith(connected: false));
    s.on('connect_error', (err) {
      state = state.copyWith(connected: false);
      final msg = err is Map ? err['message']?.toString() : err?.toString();
      if (msg != null && ['UNAUTHORIZED', 'NO_ACTIVE_ORG', 'NOT_MEMBER', 'ORG_SUSPENDED'].any(msg.contains)) {
        unawaited(ref.read(sessionProvider.notifier).reload().catchError((_) {}));
      }
    });
    s.on('message:new', (d) => _onMessage(Message.fromJson(_map(d)), incoming: true));
    s.on('message:updated', (d) => _onMessage(Message.fromJson(_map(d))));
    s.on('receipt:update', (d) => _onReceipt(_map(d)));
    s.on('conversation:upsert', (d) => upsertConversation(Conversation.fromJson(_map(d))));
    s.on('conversation:removed', (d) => removeConversation(_map(d)['conversationId'].toString()));
    s.on('typing', (d) => _onTyping(_map(d)));
    s.on('presence', (d) => _setPresence([Presence.fromJson(_map(d))]));
    s.on('poke', (d) => uiEvents.add(('poke', _map(d))));
    s.on('session:force-logout', (d) {
      uiEvents.add(('force-logout', _map(d)));
      unawaited(ref.read(sessionProvider.notifier).forceLogout(_map(d)['reason']?.toString() ?? 'revoked'));
    });
    s.on('org:settings', (_) => unawaited(ref.read(sessionProvider.notifier).reload().catchError((_) {})));
    s.on('org:recording-notice', (d) {
      final n = RecordingNotice.fromJson(d);
      if (n != null) ref.read(recordingNoticeProvider.notifier).show(n);
    });
    for (final ev in const [
      'call:incoming',
      'call:answered',
      'call:ice',
      'call:ended',
      'call:started',
      'call:participants',
      'call:recording',
      'call:screen',
    ]) {
      s.on(ev, (d) => callEvents.add((ev, _map(d))));
    }
    s.connect();
    _typingSweep = Timer.periodic(const Duration(seconds: 2), (_) => _sweepTyping());
  }

  void _teardown() {
    _socket?.dispose();
    _socket = null;
    _typingSweep?.cancel();
    _lookupTimer?.cancel();
  }

  static Map<String, dynamic> _map(dynamic d) => Map<String, dynamic>.from(d as Map);

  // ---------------------------------------------------------------------------
  // Loading
  // ---------------------------------------------------------------------------

  Future<void> loadConversations() async {
    final list = (await _api.get<List<dynamic>>('/conversations')).map((j) => Conversation.fromJson(_map(j))).toList();
    state = state.copyWith(conversations: {for (final c in list) c.id: c});
    final ids = <String>{};
    for (final c in list) {
      ids.addAll(c.members.map((m) => m.userId));
      if (c.lastMessage != null) ids.add(c.lastMessage!.senderId);
    }
    ensureMembers(ids);
  }

  Future<void> ensureLoaded(String conversationId) async {
    final cur = state.messages[conversationId];
    if (cur != null && (cur.loaded || cur.loading)) return;
    _setMessages(conversationId, (cur ?? const ConvMessages()).copyWith(loading: true));
    try {
      final page = (await _api.get<List<dynamic>>('/conversations/$conversationId/messages', query: {'limit': _page}))
          .map((j) => Message.fromJson(_map(j)))
          .toList();
      final existing = state.messages[conversationId]?.items ?? const [];
      final merged = _mergeSorted(page, existing);
      _setMessages(conversationId, ConvMessages(items: merged, hasMore: page.length == _page, loaded: true));
      ensureMembers(page.map((m) => m.senderId));
    } catch (_) {
      _setMessages(conversationId, (state.messages[conversationId] ?? const ConvMessages()).copyWith(loading: false));
    }
  }

  Future<void> loadOlder(String conversationId) async {
    final cur = state.messages[conversationId];
    if (cur == null || cur.loading || !cur.hasMore || cur.items.isEmpty) return;
    _setMessages(conversationId, cur.copyWith(loading: true));
    try {
      final page = (await _api.get<List<dynamic>>('/conversations/$conversationId/messages',
              query: {'limit': _page, 'beforeSeq': cur.items.first.seq}))
          .map((j) => Message.fromJson(_map(j)))
          .toList();
      final c = state.messages[conversationId]!;
      _setMessages(conversationId, c.copyWith(items: _mergeSorted(page, c.items), hasMore: page.length == _page, loading: false));
      ensureMembers(page.map((m) => m.senderId));
    } catch (_) {
      _setMessages(conversationId, state.messages[conversationId]!.copyWith(loading: false));
    }
  }

  DateTime? _syncedAt;

  Future<void> _syncAfterReconnect() async {
    final started = DateTime.now().toUtc();
    try {
      await loadConversations();
    } catch (_) {
      return;
    }
    final since = (_syncedAt ?? DateTime.now().toUtc().subtract(const Duration(days: 7))).toIso8601String();
    for (final entry in state.messages.entries.where((e) => e.value.loaded).toList()) {
      if (!state.conversations.containsKey(entry.key)) continue;
      try {
        final changes = await _api.get<List<dynamic>>('/conversations/${entry.key}/messages', query: {'updatedSince': since, 'limit': 200});
        for (final j in changes) {
          _onMessage(Message.fromJson(_map(j)));
        }
      } catch (_) {}
    }
    for (final c in state.conversations.values) {
      final mine = c.members.where((m) => m.userId == me).firstOrNull;
      if (c.lastSeq > (mine?.deliveredSeq ?? 0)) _socket?.emit('receipt:delivered', {'conversationId': c.id, 'seq': c.lastSeq});
    }
    if (state.activeId != null) markRead(state.activeId!);
    _syncedAt = started;
    await _flushOutbox();
  }

  // ---------------------------------------------------------------------------
  // Mutations from events
  // ---------------------------------------------------------------------------

  void upsertConversation(Conversation c) {
    state = state.copyWith(conversations: {...state.conversations, c.id: c});
    ensureMembers(c.members.map((m) => m.userId));
  }

  void removeConversation(String id) {
    final convs = {...state.conversations}..remove(id);
    final msgs = {...state.messages}..remove(id);
    state = state.copyWith(conversations: convs, messages: msgs, clearActive: state.activeId == id);
    uiEvents.add(('conversation-removed', {'conversationId': id}));
  }

  void _onMessage(Message m, {bool incoming = false}) {
    final convMsgs = state.messages[m.conversationId];
    final isNew = !(convMsgs?.items.any((x) => x.id == m.id) ?? false);
    final messages = convMsgs == null
        ? state.messages
        : {...state.messages, m.conversationId: convMsgs.copyWith(items: _mergeSorted([m], convMsgs.items))};
    final outboxList = state.outbox[m.conversationId];
    final outbox = outboxList != null && outboxList.any((o) => o.uid == m.uid)
        ? {...state.outbox, m.conversationId: outboxList.where((o) => o.uid != m.uid).toList()}
        : state.outbox;

    var conversations = state.conversations;
    final c = state.conversations[m.conversationId];
    if (c != null) {
      final fromOther = m.senderId != me;
      final viewing = state.activeId == m.conversationId;
      final latest = m.seq >= c.lastSeq;
      conversations = {
        ...conversations,
        c.id: c.copyWith(
          lastSeq: m.seq > c.lastSeq ? m.seq : c.lastSeq,
          lastMessage: latest || c.lastMessage?.id == m.id ? m : c.lastMessage,
          lastMessageAt: latest ? m.createdAt : c.lastMessageAt,
          unreadCount: isNew && incoming && fromOther && !viewing ? c.unreadCount + 1 : c.unreadCount,
          members: fromOther
              ? c.members
              : c.members.map((x) => x.userId == me ? x.copyWith(readSeq: m.seq, deliveredSeq: m.seq) : x).toList(),
        ),
      };
    }
    state = state.copyWith(messages: messages, outbox: outbox, conversations: conversations);
    if (!state.members.containsKey(m.senderId)) ensureMembers([m.senderId]);

    if (incoming && isNew && m.senderId != me) {
      _socket?.emit('receipt:delivered', {'conversationId': m.conversationId, 'seq': m.seq});
      if (state.activeId == m.conversationId) {
        markRead(m.conversationId);
      } else {
        uiEvents.add(('message', {'conversationId': m.conversationId, 'senderId': m.senderId}));
      }
    }
  }

  void _onReceipt(Map<String, dynamic> r) {
    final c = state.conversations[r['conversationId']];
    if (c == null) return;
    final userId = r['userId'].toString();
    final delivered = (r['deliveredSeq'] as num).toInt();
    final read = (r['readSeq'] as num).toInt();
    final exists = c.members.any((m) => m.userId == userId);
    final members = exists
        ? c.members.map((m) => m.userId == userId ? m.copyWith(deliveredSeq: delivered, readSeq: read) : m).toList()
        : [...c.members, ConvMember(userId: userId, role: 'member', deliveredSeq: delivered, readSeq: read)];
    final unread = userId == me ? (c.lastSeq - read).clamp(0, 1 << 30) : c.unreadCount;
    state = state.copyWith(conversations: {...state.conversations, c.id: c.copyWith(members: members, unreadCount: unread)});
  }

  void _onTyping(Map<String, dynamic> t) {
    final cid = t['conversationId'].toString();
    final uid = t['userId'].toString();
    final conv = {...(state.typing[cid] ?? {})};
    if (t['typing'] == true) {
      conv[uid] = DateTime.now().add(const Duration(seconds: 6));
    } else {
      conv.remove(uid);
    }
    state = state.copyWith(typing: {...state.typing, cid: conv});
  }

  void _sweepTyping() {
    final now = DateTime.now();
    var changed = false;
    final next = <String, Map<String, DateTime>>{};
    for (final e in state.typing.entries) {
      final kept = Map.of(e.value)..removeWhere((_, exp) => exp.isBefore(now));
      if (kept.length != e.value.length) changed = true;
      next[e.key] = kept;
    }
    if (changed) state = state.copyWith(typing: next);
  }

  void _setPresence(List<Presence> list) {
    state = state.copyWith(presence: {...state.presence, for (final p in list) p.userId: p});
  }

  void ensureMembers(Iterable<String> ids) {
    for (final id in ids) {
      if (id.isNotEmpty && !state.members.containsKey(id)) _lookupQueue.add(id);
    }
    if (_lookupQueue.isEmpty || _lookupTimer != null) return;
    _lookupTimer = Timer(const Duration(milliseconds: 60), () async {
      _lookupTimer = null;
      final ids = _lookupQueue.toList();
      _lookupQueue.clear();
      for (var i = 0; i < ids.length; i += 400) {
        final chunk = ids.sublist(i, (i + 400).clamp(0, ids.length));
        try {
          final list = (await _api.get<List<dynamic>>('/members/lookup', query: {'ids': chunk.join(',')}))
              .map((j) => MemberProfile.fromJson(_map(j)));
          state = state.copyWith(members: {...state.members, for (final p in list) p.userId: p});
          if (_socket?.connected == true) {
            final res = await _socket!.request('presence:query', {'userIds': chunk});
            if (res is List) _setPresence(res.map((p) => Presence.fromJson(_map(p))).toList());
          }
        } catch (_) {
          _lookupQueue.addAll(chunk);
          Timer(const Duration(seconds: 3), () => ensureMembers(const []));
        }
      }
    });
  }

  void setMember(MemberProfile p) => state = state.copyWith(members: {...state.members, p.userId: p});

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  void setActive(String? id) {
    state = id == null ? state.copyWith(clearActive: true) : state.copyWith(activeId: id);
    if (id != null) {
      unawaited(ensureLoaded(id));
      markRead(id);
    }
  }

  void markRead(String conversationId) {
    final c = state.conversations[conversationId];
    if (c == null) return;
    final mine = c.members.where((m) => m.userId == me).firstOrNull;
    if (c.unreadCount == 0 && (mine?.readSeq ?? 0) >= c.lastSeq) return;
    state = state.copyWith(conversations: {...state.conversations, c.id: c.copyWith(unreadCount: 0)});
    if (c.lastSeq > 0) _socket?.emit('receipt:read', {'conversationId': conversationId, 'seq': c.lastSeq});
  }

  Future<void> send(String conversationId, {required String type, String? text, String? fileId, String? replyToId}) async {
    final item = OutboxItem(uid: _uuid.v4(), conversationId: conversationId, type: type, text: text, fileId: fileId, replyToId: replyToId);
    state = state.copyWith(outbox: {
      ...state.outbox,
      conversationId: [...(state.outbox[conversationId] ?? const []), item],
    });
    if (_socket?.connected == true) await _sendItem(item);
  }

  Future<void> _sendItem(OutboxItem item) async {
    try {
      final res = await _socket!.request('message:send', item.toPayload());
      _onMessage(Message.fromJson(_map(res)));
    } on SocketAckException catch (e) {
      if (e.code == 'TIMEOUT' || _socket?.connected != true) return; // stays pending, retried on reconnect
      _replaceOutbox(item.markFailed(e.message));
    }
  }

  void _replaceOutbox(OutboxItem item) {
    final list = state.outbox[item.conversationId] ?? const [];
    state = state.copyWith(outbox: {
      ...state.outbox,
      item.conversationId: list.map((o) => o.uid == item.uid ? item : o).toList(),
    });
  }

  Future<void> retry(OutboxItem item) async {
    final again = item.retrying();
    _replaceOutbox(again);
    if (_socket?.connected == true) await _sendItem(again);
  }

  void discard(OutboxItem item) {
    final list = state.outbox[item.conversationId] ?? const [];
    state = state.copyWith(outbox: {...state.outbox, item.conversationId: list.where((o) => o.uid != item.uid).toList()});
  }

  Future<void> _flushOutbox() async {
    final pending = state.outbox.values.expand((l) => l).where((o) => !o.failed).toList();
    for (final item in pending) {
      if (_socket?.connected != true) break;
      await _sendItem(item);
    }
  }

  Future<void> editMessage(String messageId, String text) => _socket!.request('message:edit', {'messageId': messageId, 'text': text});
  Future<void> deleteMessage(String messageId) => _socket!.request('message:delete', {'messageId': messageId});
  Future<void> poke(String conversationId) => _socket!.request('poke', {'conversationId': conversationId});

  DateTime _lastTyping = DateTime.fromMillisecondsSinceEpoch(0);
  void typing(String conversationId, bool isTyping) {
    final now = DateTime.now();
    if (isTyping && now.difference(_lastTyping).inSeconds < 3) return;
    _lastTyping = isTyping ? now : DateTime.fromMillisecondsSinceEpoch(0);
    _socket?.emit('typing', {'conversationId': conversationId, 'typing': isTyping});
  }

  Future<Conversation> openDirect(String userId) async {
    final c = Conversation.fromJson(_map(await _api.post<Map<String, dynamic>>('/conversations/direct', body: {'userId': userId})));
    upsertConversation(c);
    return c;
  }

  Future<Conversation> createGroup(String type, String name, List<String> memberIds) async {
    final c = Conversation.fromJson(_map(await _api.post<Map<String, dynamic>>('/conversations/groups',
        body: {'type': type, 'name': name, 'memberIds': memberIds})));
    upsertConversation(c);
    return c;
  }

  // ---------------------------------------------------------------------------
  // Contacts (local, per org)
  // ---------------------------------------------------------------------------

  String get _contactsKey => 'contacts:$_orgId:$me';

  Future<void> _loadContacts() async {
    final raw = ref.read(configProvider).prefs.getString(_contactsKey);
    if (raw == null) return;
    final list = (jsonDecode(raw) as List).map((j) => Contact.fromJson(_map(j))).toList();
    state = state.copyWith(contacts: list);
    ensureMembers(list.map((c) => c.userId));
  }

  Future<void> _saveContacts(List<Contact> list) async {
    state = state.copyWith(contacts: list);
    await ref.read(configProvider).prefs.setString(_contactsKey, jsonEncode(list.map((c) => c.toJson()).toList()));
  }

  Future<MemberProfile> verifyHandle(String handle) async {
    final p = MemberProfile.fromJson(_map(await _api.get<Map<String, dynamic>>('/contacts/verify',
        query: {'handle': handle.trim().replaceFirst('@', '')})));
    setMember(p);
    return p;
  }

  Future<void> addContact(MemberProfile p) =>
      _saveContacts([...state.contacts.where((c) => c.userId != p.userId), Contact(userId: p.userId, handle: p.handle ?? '', name: p.name)]);

  Future<void> removeContact(String userId) => _saveContacts(state.contacts.where((c) => c.userId != userId).toList());

  // ---------------------------------------------------------------------------

  void _setMessages(String id, ConvMessages m) => state = state.copyWith(messages: {...state.messages, id: m});

  static List<Message> _mergeSorted(List<Message> incoming, List<Message> existing) {
    final byId = <String, Message>{for (final m in existing) m.id: m};
    for (final m in incoming) {
      byId[m.id] = m;
    }
    return byId.values.toList()..sort((a, b) => a.seq.compareTo(b.seq));
  }
}

final chatProvider = NotifierProvider<ChatController, ChatState>(ChatController.new);
