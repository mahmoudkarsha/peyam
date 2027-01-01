import 'dart:async';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:mobile/data/repositories/chat/chat_json.dart';
import 'package:mobile/data/repositories/chat/chat_repository.dart';
import 'package:mobile/data/services/chat_store.dart';
import 'package:mobile/data/services/file_transfer.dart';
import 'package:mobile/data/services/live_connection.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/shared/errors/api_error.dart';
import 'package:mobile/shared/http/idempotency_key.dart';
import 'package:sdk_api/sdk_api.dart' as api;

/// How many messages come at once.
const _page = 50;

/// How many messages of a conversation stay on the phone.
const _kept = 200;

/// Above this, a file goes by a link of its own (`createFileUpload`).
const _directUpload = 20 * 1024 * 1024;

/// [ChatRepository] against the API and the live connection.
class ChatRepositoryRemote implements ChatRepository {
  /// One per person and organization.
  ChatRepositoryRemote({
    required this.userId,
    required this.documentName,
    required this._conversations,
    required this._messages,
    required this._files,
    required this._presence,
    required this._live,
    required this._store,
    required this._transfer,
    this.typingTime = const Duration(seconds: 6),
  });

  /// Who is signed in.
  final String userId;

  /// The name of the document on the phone.
  final String documentName;

  /// How long "writes" stays without another sign.
  final Duration typingTime;

  final api.ConversationsApi _conversations;
  final api.MessagesApi _messages;
  final api.FilesApi _files;
  final api.PresenceApi _presence;
  final LiveConnection _live;
  final ChatStore _store;
  final FileTransfer _transfer;

  final _changes = StreamController<ChatSnapshot>.broadcast(sync: true);
  final _notices = StreamController<ChatNotice>.broadcast(sync: true);
  final _subscriptions = <StreamSubscription<Object?>>[];
  final _typingTimers = <String, Timer>{};
  ChatSnapshot _current = const ChatSnapshot();
  String? _cursor;
  String? _open;
  bool _inFront = true;
  bool _disposed = false;
  Timer? _save;
  Timer? _again;
  Future<void>? _syncing;
  bool _sending = false;
  final _uploads = <String, CancelToken>{};
  bool _sendAgain = false;
  DateTime _typed = DateTime.fromMillisecondsSinceEpoch(0);

  @override
  ChatSnapshot get current => _current;

  @override
  Stream<ChatSnapshot> get changes => _changes.stream;

  @override
  Stream<ChatNotice> get notices => _notices.stream;

  void _emit(ChatSnapshot next) {
    if (_disposed) return;
    _current = next;
    _changes.add(next);
    _save ??= Timer(const Duration(milliseconds: 500), () {
      _save = null;
      unawaited(_persist());
    });
  }

  Future<void> _persist() async {
    if (_disposed) return;
    await _store.write(documentName, {
      'cursor': ?_cursor,
      'conversations': [
        for (final c in _current.conversations) conversationJson(c),
      ],
      'histories': {
        for (final MapEntry(:key, value: history) in _current.histories.entries)
          if (history.isLoaded)
            key: {
              'hasMore': history.hasMore || history.messages.length > _kept,
              'messages': [
                for (final m in history.messages.skip(
                  history.messages.length > _kept
                      ? history.messages.length - _kept
                      : 0,
                ))
                  messageJson(m),
              ],
            },
      },
      'outbox': [for (final item in _current.outbox) outgoingJson(item)],
    });
  }

  Future<void> _restore() async {
    final document = await _store.read(documentName);
    if (document == null || _disposed) return;
    _cursor = document['cursor'] as String?;
    final histories = (document['histories'] as Map? ?? {})
        .cast<String, dynamic>();
    _emit(
      _current.copyWith(
        conversations: _sorted([
          for (final c in document['conversations'] as List? ?? <Object>[])
            conversationFrom((c as Map).cast()),
        ]),
        histories: {
          for (final MapEntry(:key, :value) in histories.entries)
            key: History(
              isLoaded: true,
              hasMore: (value as Map)['hasMore'] == true,
              messages: [
                for (final m in value['messages'] as List)
                  messageFrom((m as Map).cast()),
              ],
            ),
        },
        outbox: [
          for (final item in document['outbox'] as List? ?? <Object>[])
            outgoingFrom((item as Map).cast()),
        ],
        isLoaded: true,
      ),
    );
  }

  @override
  Future<void> start() async {
    _subscriptions
      ..add(_live.events.listen(_onEvent))
      ..add(_live.connected.listen(_onConnected));
    await _restore();
    if (_disposed) return;
    _live.start();
    if (!_live.isConnected) await _sync();
  }

  @override
  Future<void> resume() async {
    _inFront = true;
    _live.reconnectNow();
    await _sync();
    if (_open case final open?) _markRead(open);
  }

  @override
  void pause() {
    _inFront = false;
    unawaited(_persist());
  }

  void _onConnected(bool connected) {
    _emit(_current.copyWith(isConnected: connected, typing: {}));
    if (connected) unawaited(_sync());
  }

  @override
  Future<void> refresh() => _sync(full: true);

  /// Asks for what was missed, or for everything, and sends what waits.
  Future<void> _sync({bool full = false}) =>
      _syncing ??= _catchUp(full: full).whenComplete(() => _syncing = null);

  Future<void> _catchUp({required bool full}) async {
    try {
      if (full || _cursor == null) {
        await _loadConversations();
      } else {
        try {
          await _loadChanges();
        } on ApiError catch (error) {
          if (error.code.code != 'CHANGES_CURSOR_EXPIRED') rethrow;
          // Too long away: what is on the phone may have gaps by now.
          _cursor = null;
          _emit(_current.copyWith(histories: {}));
          await _loadConversations();
        }
      }
    } on ApiError {
      if (!_current.isLoaded) _emit(_current.copyWith(loadFailed: true));
      return;
    }
    if (_disposed) return;
    _confirmDelivered();
    if (_open case final open?) {
      if (!(_current.histories[open]?.isLoaded ?? false)) {
        await loadHistory(open);
      }
      _markRead(open);
    }
    await _loadPresence();
    await _checkFiles();
    await _flush();
  }

  Future<void> _loadConversations() async {
    final all = <Conversation>[];
    String? cursor;
    String? changesCursor;
    do {
      final page = (await _conversations.listConversations(
        limit: 100,
        cursor: cursor,
      )).data!;
      changesCursor ??= page.changesCursor;
      cursor = page.nextCursor;
      all.addAll(page.items.map((c) => conversationFrom(c.toJson())));
    } while (cursor != null);
    final ids = {for (final c in all) c.id};
    _cursor = changesCursor;
    final stale = {
      for (final c in all)
        if (_current.histories[c.id] case final history?
            when history.isLoaded &&
                history.messages.isNotEmpty &&
                history.messages.last.number < c.lastNumber)
          c.id,
    };
    _emit(
      _current.copyWith(
        conversations: _sorted(all),
        histories: {
          for (final entry in _current.histories.entries)
            if (ids.contains(entry.key)) entry.key: entry.value,
        },
        isLoaded: true,
        loadFailed: false,
      ),
    );
    for (final id in stale) {
      await _loadNewer(id);
    }
  }

  Future<void> _loadChanges() async {
    var more = true;
    while (more) {
      final changes = (await _messages.listChanges(
        cursor: _cursor!,
        limit: 100,
      )).data!;
      if (_disposed) return;
      for (final conversation in changes.conversations) {
        upsert(conversationFrom(conversation.toJson()));
      }
      for (final message in changes.messages) {
        _apply(messageFrom(message.toJson()));
      }
      changes.removedConversationIds.forEach(remove);
      _cursor = changes.nextCursor;
      more = changes.hasMore;
    }
    _emit(_current.copyWith(isLoaded: true, loadFailed: false));
  }

  static List<Conversation> _sorted(List<Conversation> list) =>
      list..sort((a, b) => b.lastActivityAt.compareTo(a.lastActivityAt));

  Conversation? _conversation(String id) => _current.conversation(id);

  void _put(Conversation conversation) => _emit(
    _current.copyWith(
      conversations: _sorted([
        for (final c in _current.conversations)
          if (c.id != conversation.id) c,
        conversation,
      ]),
    ),
  );

  void _history(String id, History history) =>
      _emit(_current.copyWith(histories: {..._current.histories, id: history}));

  @override
  void upsert(Conversation conversation) {
    _put(conversation);
    if (conversation.id == _open) _markRead(conversation.id);
  }

  @override
  void remove(String conversationId) {
    for (final item in _current.outbox) {
      if (item.conversationId == conversationId) _deleteCopy(item);
    }
    _emit(
      _current.copyWith(
        conversations: [
          for (final c in _current.conversations)
            if (c.id != conversationId) c,
        ],
        histories: {..._current.histories}..remove(conversationId),
        outbox: [
          for (final item in _current.outbox)
            if (item.conversationId != conversationId) item,
        ],
      ),
    );
  }

  /// A new, edited or deleted message.
  void _apply(Message message) {
    final id = message.conversationId;
    final history = _current.histories[id];
    if (history != null && history.isLoaded) {
      final messages = history.messages;
      final last = messages.isEmpty ? 0 : messages.last.number;
      final isOlder =
          messages.isNotEmpty && message.number < messages.first.number;
      if (last > 0 && message.number > last + 1) {
        unawaited(_loadNewer(id));
      } else if (!isOlder) {
        _history(id, history.copyWith(messages: _merge(messages, [message])));
      }
    }
    var conversation = _conversation(id);
    if (conversation != null) {
      final isMine = message.sender.userId == userId;
      if (message.number > conversation.lastNumber) {
        conversation = conversation.copyWith(
          lastNumber: message.number,
          lastMessage: message,
          lastActivityAt: message.createdAt,
          unreadCount: isMine ? 0 : conversation.unreadCount + 1,
          myReadNumber: isMine ? message.number : null,
          myDeliveredNumber: isMine ? message.number : null,
        );
        _put(conversation);
      } else if (conversation.lastMessage?.id == message.id) {
        _put(conversation.copyWith(lastMessage: message));
      }
    }
    _sent(message);
  }

  /// A message that is there no longer waits.
  void _sent(Message message) {
    if (message.sender.userId != userId) return;
    for (final item in _current.outbox) {
      if (item.clientMessageId == message.clientMessageId) _drop(item);
    }
  }

  /// Takes a message out of the queue.
  void _drop(Outgoing item) {
    _deleteCopy(item);
    _emit(
      _current.copyWith(
        outbox: [
          for (final other in _current.outbox)
            if (other.clientMessageId != item.clientMessageId) other,
        ],
      ),
    );
  }

  static List<Message> _merge(List<Message> old, List<Message> next) {
    final byNumber = {for (final m in old) m.number: m};
    for (final m in next) {
      byNumber[m.number] = m;
    }
    return byNumber.values.toList()
      ..sort((a, b) => a.number.compareTo(b.number));
  }

  Future<List<Message>> _fetch(
    String id, {
    int? before,
    int? after,
    void Function(bool hasMore)? more,
  }) async {
    final page = (await _messages.listMessages(
      conversationId: id,
      limit: _page,
      beforeNumber: before,
      afterNumber: after,
    )).data!;
    more?.call(page.hasMore);
    return [for (final m in page.items) messageFrom(m.toJson())];
  }

  Future<void> _loadNewer(String id) async {
    var more = true;
    while (more && !_disposed) {
      final history = _current.histories[id];
      if (history == null || history.messages.isEmpty) return;
      final List<Message> newer;
      try {
        newer = await _fetch(
          id,
          after: history.messages.last.number,
          more: (value) => more = value,
        );
      } on ApiError {
        return;
      }
      final now = _current.histories[id];
      if (now == null || newer.isEmpty) return;
      _history(id, now.copyWith(messages: _merge(now.messages, newer)));
      newer.forEach(_sent);
    }
  }

  @override
  Future<void> loadHistory(String conversationId) async {
    final history = _current.histories[conversationId] ?? const History();
    if (history.isLoading) return;
    if (history.isLoaded && history.messages.isNotEmpty) {
      return _loadNewer(conversationId);
    }
    _history(conversationId, history.copyWith(isLoading: true));
    try {
      var hasMore = false;
      final messages = await _fetch(
        conversationId,
        more: (value) => hasMore = value,
      );
      final now = _current.histories[conversationId] ?? const History();
      _history(
        conversationId,
        History(
          messages: _merge(now.messages, messages),
          hasMore: hasMore,
          isLoaded: true,
        ),
      );
      messages.forEach(_sent);
    } on ApiError {
      _history(
        conversationId,
        history.copyWith(isLoading: false, failed: true),
      );
    }
  }

  @override
  Future<void> loadOlder(String conversationId) async {
    final history = _current.histories[conversationId];
    if (history == null ||
        history.isLoading ||
        !history.hasMore ||
        history.messages.isEmpty) {
      return;
    }
    _history(conversationId, history.copyWith(isLoading: true));
    try {
      var hasMore = false;
      final older = await _fetch(
        conversationId,
        before: history.messages.first.number,
        more: (value) => hasMore = value,
      );
      final now = _current.histories[conversationId];
      if (now == null) return;
      _history(
        conversationId,
        now.copyWith(
          messages: _merge(older, now.messages),
          hasMore: hasMore,
          isLoading: false,
        ),
      );
    } on ApiError {
      final now = _current.histories[conversationId];
      if (now != null) {
        _history(conversationId, now.copyWith(isLoading: false, failed: true));
      }
    }
  }

  @override
  void setOpen(String? conversationId) {
    _open = conversationId;
    if (conversationId != null) _markRead(conversationId);
  }

  void _markRead(String id) {
    final conversation = _conversation(id);
    if (conversation == null || !_inFront) return;
    final last = conversation.lastNumber;
    if (conversation.unreadCount == 0 && conversation.myReadNumber >= last) {
      return;
    }
    _put(
      conversation.copyWith(
        unreadCount: 0,
        myReadNumber: last,
        myDeliveredNumber: last,
      ),
    );
    _receipt(id, {'readNumber': last, 'deliveredNumber': last});
  }

  void _confirmDelivered() {
    for (final c in _current.conversations) {
      if (c.lastNumber <= c.myDeliveredNumber) continue;
      _put(c.copyWith(myDeliveredNumber: c.lastNumber));
      _receipt(c.id, {'deliveredNumber': c.lastNumber});
    }
  }

  void _receipt(String id, Map<String, int> receipt) {
    if (_live.isConnected) {
      unawaited(
        _live.send('RECEIPT_SEND', {'conversationId': id, 'receipt': receipt}),
      );
    } else {
      unawaited(
        _messages
            .updateReceipt(
              conversationId: id,
              receipt: api.Receipt.fromJson(receipt),
            )
            .then<void>((_) {})
            .catchError((Object _) {}),
      );
    }
  }

  /// Who else is asked for, such as the members of a group that was looked at.
  final _watched = <String>{};

  @override
  Future<void> watchPresence(Iterable<String> userIds) async {
    _watched.addAll(userIds);
    await _loadPresence();
  }

  Future<void> _loadPresence() async {
    final ids = {
      for (final c in _current.conversations) ?c.otherMember?.userId,
      ..._watched,
    };
    if (ids.isEmpty) return;
    final online = <String>{};
    final lastSeen = <String, DateTime>{};
    try {
      for (var i = 0; i < ids.length; i += 100) {
        final list = (await _presence.listPresences(
          userId: ids.skip(i).take(100).toList(),
        )).data!;
        for (final presence in list.items) {
          if (presence.online) online.add(presence.userId);
          if (presence.lastSeenAt case final time?) {
            lastSeen[presence.userId] = time;
          }
        }
      }
    } on ApiError {
      return;
    }
    _emit(_current.copyWith(online: online, lastSeen: lastSeen));
  }

  Json? _object(Object? value) =>
      value is Map ? value.cast<String, dynamic>() : null;

  void _onEvent(LiveEvent event) {
    final data = event.data;
    switch (event.type) {
      case 'MESSAGE_CREATED' || 'MESSAGE_CHANGED':
        final message = messageFrom(_object(data['message'])!);
        _apply(message);
        if (event.type == 'MESSAGE_CREATED') _received(message);
      case 'CONVERSATION_CHANGED':
        final conversation = conversationFrom(_object(data['conversation'])!);
        upsert(conversation);
        unawaited(_loadPresence());
      case 'CONVERSATION_REMOVED':
        remove('${data['conversationId']}');
      case 'RECEIPT_CHANGED':
        _onReceipt(_object(data['receipt'])!);
      case 'TYPING_CHANGED':
        _onTyping(
          '${data['conversationId']}',
          personFrom(_object(data['person'])!),
          isTyping: data['typing'] == true,
        );
      case 'POKED':
        _notices.add(
          Poked(
            '${data['conversationId']}',
            personFrom(_object(data['person'])!),
          ),
        );
      case 'PRESENCE_CHANGED':
        final presence = _object(data['presence'])!;
        final id = '${presence['userId']}';
        final seen = DateTime.tryParse('${presence['lastSeenAt']}');
        _emit(
          _current.copyWith(
            online: presence['online'] == true
                ? {..._current.online, id}
                : ({..._current.online}..remove(id)),
            lastSeen: seen == null ? null : {..._current.lastSeen, id: seen},
          ),
        );
      case 'FILE_CHECKED':
        final file = _object(data['file'])!;
        _fileChecked('${file['id']}', '${file['status']}');
    }
  }

  void _received(Message message) {
    if (message.sender.userId == userId) return;
    _onTyping(message.conversationId, message.sender, isTyping: false);
    final conversation = _conversation(message.conversationId);
    if (conversation == null) {
      // A conversation that isn't known yet.
      unawaited(_sync(full: true));
    } else if (message.conversationId == _open && _inFront) {
      _markRead(message.conversationId);
    } else if (message.number > conversation.myDeliveredNumber) {
      _put(conversation.copyWith(myDeliveredNumber: message.number));
      _receipt(message.conversationId, {'deliveredNumber': message.number});
    }
  }

  void _onReceipt(Json receipt) {
    final conversation = _conversation('${receipt['conversationId']}');
    if (conversation == null) return;
    var next = conversation.copyWith(
      deliveredToAllNumber: (receipt['deliveredToAllNumber'] as num?)?.toInt(),
      readByAllNumber: (receipt['readByAllNumber'] as num?)?.toInt(),
    );
    // Read on another device of the same person.
    final read = (receipt['readNumber'] as num?)?.toInt() ?? 0;
    if (receipt['userId'] == userId && read > next.myReadNumber) {
      next = next.copyWith(
        myReadNumber: read,
        unreadCount: read >= next.lastNumber ? 0 : null,
      );
    }
    _put(next);
  }

  void _onTyping(String id, Person person, {required bool isTyping}) {
    if (person.userId == userId) return;
    final key = '$id ${person.userId}';
    _typingTimers.remove(key)?.cancel();
    final others = [
      for (final p in _current.typing[id] ?? const <Person>[])
        if (p.userId != person.userId) p,
    ];
    if (isTyping) {
      _typingTimers[key] = Timer(
        typingTime,
        () => _onTyping(id, person, isTyping: false),
      );
    } else if (others.length == (_current.typing[id]?.length ?? 0)) {
      return;
    }
    _emit(
      _current.copyWith(
        typing: {
          ..._current.typing,
          id: [...others, if (isTyping) person],
        },
      ),
    );
  }

  @override
  void typing(String conversationId, {required bool isTyping}) {
    final now = DateTime.now();
    // `true` again at most every 3 seconds; `false` only after a `true`.
    if (isTyping && now.difference(_typed).inSeconds < 3) return;
    if (!isTyping && _typed.millisecondsSinceEpoch == 0) return;
    _typed = isTyping ? now : DateTime.fromMillisecondsSinceEpoch(0);
    unawaited(
      _live.send('TYPING_SEND', {
        'conversationId': conversationId,
        'typing': isTyping,
      }),
    );
  }

  @override
  Future<bool> poke(String conversationId) async {
    final answer = await _live.send('POKE_SEND', {
      'conversationId': conversationId,
    });
    return answer?['ok'] == true;
  }

  @override
  Future<void> send(
    String conversationId, {
    required MessageType type,
    String? text,
    Attachment? file,
    String? replyToId,
  }) async {
    _typed = DateTime.fromMillisecondsSinceEpoch(0);
    final item = Outgoing(
      clientMessageId: await IdempotencyKey().use((key) async => key),
      conversationId: conversationId,
      type: type,
      createdAt: DateTime.now(),
      text: text,
      file: file,
      replyToId: replyToId,
    );
    _emit(_current.copyWith(outbox: [..._current.outbox, item]));
    // Before anything is sent, so that closing the app loses nothing.
    await _persist();
    await _flush();
  }

  void _update(Outgoing item) => _emit(
    _current.copyWith(
      outbox: [
        for (final other in _current.outbox)
          other.clientMessageId == item.clientMessageId ? item : other,
      ],
    ),
  );

  bool _waits(Outgoing item) =>
      _current.outbox.any((o) => o.clientMessageId == item.clientMessageId);

  /// Sends what waits, each conversation in its order, one at a time.
  Future<void> _flush() async {
    if (_sending) {
      _sendAgain = true;
      return;
    }
    _sending = true;
    try {
      do {
        _sendAgain = false;
        _again?.cancel();
        // A conversation whose next message can't go out yet.
        final held = <String>{};
        while (!_disposed) {
          final item = _current.outbox
              .where(
                (o) =>
                    o.state != OutgoingState.failed &&
                    !held.contains(o.conversationId),
              )
              .firstOrNull;
          if (item == null) break;
          if (item.state == OutgoingState.checking) {
            held.add(item.conversationId);
          } else if (!await _sendOne(item)) {
            held.add(item.conversationId);
          }
        }
      } while (_sendAgain && !_disposed);
    } finally {
      _sending = false;
    }
  }

  /// False when the message still waits.
  Future<bool> _sendOne(Outgoing item) async {
    var now = item.copyWith(state: OutgoingState.sending);
    _update(now);
    try {
      if (now.file != null && now.fileId == null) {
        now = await _upload(now);
        if (!_waits(now)) return true;
        _update(now);
        if (now.state != OutgoingState.sending) return false;
      }
      final message = <String, dynamic>{
        'clientMessageId': now.clientMessageId,
        'type': now.type.name.toUpperCase(),
        'text': ?now.text,
        'fileId': ?now.fileId,
        'replyToMessageId': ?now.replyToId,
      };
      final stored = await _deliver(now.conversationId, message);
      _apply(stored);
      // Stored is stored: it never goes round again, whatever came back.
      if (_waits(now)) _drop(now);
      return true;
    } on ApiError catch (error) {
      if (!_waits(now)) return true;
      // The upload may have got further than `now` knows.
      now = _latest(now);
      final code = error.rawCode;
      if (code == 'FILE_NOT_READY') {
        _update(now.copyWith(state: OutgoingState.checking));
      } else if (error.isRefusal && error.response?.statusCode != 429) {
        _update(now.copyWith(state: OutgoingState.failed, errorCode: code));
      } else {
        // No connection, too many, or a fault: the same again, later.
        _update(now.copyWith(state: OutgoingState.waiting));
        _again = Timer(const Duration(seconds: 15), () => unawaited(_flush()));
      }
      return false;
    } on FileSystemException {
      // The file on the phone is gone.
      _update(
        now.copyWith(state: OutgoingState.failed, errorCode: 'FILE_NOT_FOUND'),
      );
      return false;
    }
  }

  Outgoing _latest(Outgoing item) => _current.outbox.firstWhere(
    (o) => o.clientMessageId == item.clientMessageId,
    orElse: () => item,
  );

  /// Over the live connection, or over HTTP without one.
  Future<Message> _deliver(String conversationId, Json message) async {
    final reply = await _live.send('MESSAGE_SEND', {
      'conversationId': conversationId,
      'message': message,
    });
    if (reply != null && reply['ok'] == true) {
      return messageFrom(_object(reply['message'])!);
    }
    if (reply != null) {
      final problem = _object(reply['problem']) ?? {};
      final request = RequestOptions(path: 'MESSAGE_SEND');
      throw ApiError.from(
        DioException(
          requestOptions: request,
          response: Response<Object>(
            requestOptions: request,
            statusCode: (problem['status'] as num?)?.toInt() ?? 500,
            data: problem,
          ),
        ),
      );
    }
    final stored = (await _messages.sendMessage(
      conversationId: conversationId,
      newMessage: api.NewMessage.fromJson(message),
    )).data!;
    return messageFrom(stored.toJson());
  }

  Future<Outgoing> _upload(Outgoing item) async {
    final file = item.file!;
    if (!File(file.path).existsSync()) {
      throw const FileSystemException('Gone');
    }
    var now = item;
    final String fileId;
    var status = 'PENDING';
    final cancel = _uploads[item.clientMessageId] = CancelToken();
    try {
      if (file.sizeBytes <= _directUpload) {
        final stored = (await _files.createFile(
          purpose: api.FilePurpose.MESSAGE,
          file: await MultipartFile.fromFile(file.path, filename: file.name),
          idempotencyKey: now.clientMessageId,
          cancelToken: cancel,
          onSendProgress: (sent, total) =>
              _progress(item.clientMessageId, sent, total),
        )).data!;
        fileId = stored.id;
        status = stored.status.value;
      } else {
        (now, fileId) = await _uploadLarge(now, file, cancel);
      }
    } on ApiError {
      rethrow;
    } on DioException catch (error) {
      throw ApiError.from(error);
    } finally {
      _uploads.remove(item.clientMessageId);
      _progress(item.clientMessageId, 0, 0);
    }
    return switch (status) {
      'READY' => now.copyWith(state: OutgoingState.sending, fileId: fileId),
      'REJECTED' => _refused(now),
      _ => now.copyWith(state: OutgoingState.checking, fileId: fileId),
    };
  }

  /// A large file goes to a link of its own. A try after a failed one goes on
  /// with the upload that was made, or deletes it first: there is never a
  /// second one beside it.
  Future<(Outgoing, String)> _uploadLarge(
    Outgoing item,
    Attachment file,
    CancelToken cancel,
  ) async {
    var now = item;
    if (now.uploadId case final id?) {
      try {
        if (now.isUploaded) {
          await _files.completeFileUpload(fileId: id);
          return (now, id);
        }
        // Its link is only for a few minutes, so it starts again.
        await _files.deleteFile(fileId: id);
      } on ApiError catch (error) {
        if (!error.isNotFound) rethrow;
      }
      now = now.withUpload();
      _update(now);
    }
    // Kept before it is used: when the answer is lost, the same key gives the
    // same upload again.
    final key = now.uploadKey ?? await IdempotencyKey().use((k) async => k);
    now = now.withUpload(key: key);
    _update(now);
    await _persist();
    final upload = (await _files.createFileUpload(
      newFileUpload: api.NewFileUpload(
        name: file.name,
        contentType: file.contentType,
        sizeBytes: file.sizeBytes,
      ),
      idempotencyKey: key,
      cancelToken: cancel,
    )).data!;
    final id = upload.file.id;
    now = now.withUpload(key: key, id: id);
    _update(now);
    await _persist();
    await _transfer.put(
      upload.uploadUrl,
      file.path,
      file.contentType,
      cancelToken: cancel,
      onProgress: (sent, total) => _progress(item.clientMessageId, sent, total),
    );
    now = now.withUpload(key: key, id: id, isUploaded: true);
    _update(now);
    await _persist();
    await _files.completeFileUpload(fileId: id);
    return (now, id);
  }

  /// How far the file of a waiting message is; without a [total] it isn't going
  /// out any more. Nothing of it is kept on the phone.
  void _progress(String clientMessageId, int sent, int total) {
    if (_disposed) return;
    // Whole percents: a large file reports thousands of pieces.
    final part = total > 0 ? (sent * 100 ~/ total) / 100 : null;
    if (_current.uploads[clientMessageId] == part) return;
    final uploads = {..._current.uploads}..remove(clientMessageId);
    if (part != null) uploads[clientMessageId] = part;
    _current = _current.copyWith(uploads: uploads);
    _changes.add(_current);
  }

  Outgoing _refused(Outgoing item) {
    _notices.add(const FileRefused());
    return item.copyWith(
      state: OutgoingState.failed,
      errorCode: 'FILE_REJECTED',
    );
  }

  void _fileChecked(String fileId, String status) {
    for (final item in _current.outbox) {
      if (item.fileId != fileId || item.state != OutgoingState.checking) {
        continue;
      }
      if (status == 'READY') {
        _update(item.copyWith(state: OutgoingState.waiting));
        unawaited(_flush());
      } else if (status == 'REJECTED') {
        _update(_refused(item));
        unawaited(_flush());
      }
    }
  }

  /// `FILE_CHECKED` may have come while nobody listened.
  Future<void> _checkFiles() async {
    for (final item in _current.outbox) {
      if (item.state != OutgoingState.checking) continue;
      try {
        final file = (await _files.getFile(fileId: item.fileId!)).data!;
        _fileChecked(file.id, file.status.value);
      } on ApiError {
        // Asked again at the next connection.
      }
    }
  }

  @override
  Future<void> retry(String clientMessageId) async {
    for (final item in _current.outbox) {
      if (item.clientMessageId != clientMessageId) continue;
      // A refused file is uploaded again.
      _update(
        item.errorCode == 'FILE_REJECTED' || item.errorCode == 'FILE_NOT_USABLE'
            ? Outgoing(
                clientMessageId: item.clientMessageId,
                conversationId: item.conversationId,
                type: item.type,
                createdAt: item.createdAt,
                text: item.text,
                file: item.file,
                replyToId: item.replyToId,
              )
            : item.copyWith(state: OutgoingState.waiting),
      );
    }
    await _flush();
  }

  @override
  Future<void> discard(String clientMessageId) async {
    for (final item in _current.outbox) {
      if (item.clientMessageId != clientMessageId) continue;
      // A file that is going out stops here.
      _uploads[clientMessageId]?.cancel();
      _deleteCopy(item);
      // An upload that was begun isn't left at the API.
      if (item.uploadId case final id?) {
        unawaited(
          _files
              .deleteFile(fileId: id)
              .then<void>((_) {})
              .catchError((Object _) {}),
        );
      }
    }
    _emit(
      _current.copyWith(
        outbox: [
          for (final item in _current.outbox)
            if (item.clientMessageId != clientMessageId) item,
        ],
      ),
    );
    await _flush();
  }

  /// The app's own copy of a file that waited.
  void _deleteCopy(Outgoing item) {
    final path = item.file?.path;
    if (path == null) return;
    unawaited(File(path).delete().then<void>((_) {}).catchError((Object _) {}));
  }

  @override
  Future<void> edit(String messageId, String text) async {
    final message = (await _messages.updateMessage(
      messageId: messageId,
      messageChanges: api.MessageChanges(text: text),
    )).data!;
    _apply(messageFrom(message.toJson()));
  }

  @override
  Future<void> delete(String messageId) async {
    await _messages.deleteMessage(messageId: messageId);
    for (final history in _current.histories.values) {
      for (final m in history.messages) {
        if (m.id != messageId) continue;
        _apply(
          Message(
            id: m.id,
            clientMessageId: m.clientMessageId,
            conversationId: m.conversationId,
            number: m.number,
            sender: m.sender,
            type: m.type,
            createdAt: m.createdAt,
            deletedAt: DateTime.now(),
          ),
        );
      }
    }
  }

  @override
  Future<void> dispose() async {
    _disposed = true;
    _save?.cancel();
    _again?.cancel();
    for (final timer in _typingTimers.values) {
      timer.cancel();
    }
    for (final subscription in _subscriptions) {
      unawaited(subscription.cancel());
    }
    _live.stop();
    unawaited(_changes.close());
    unawaited(_notices.close());
  }
}
