import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:cryptography/cryptography.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:path_provider/path_provider.dart';

/// What stays on the phone of the chats: one document per person and
/// organization.
abstract interface class ChatStore {
  /// The document, or null.
  Future<Map<String, dynamic>?> read(String name);

  /// Replaces the document.
  Future<void> write(String name, Map<String, dynamic> document);

  /// Deletes every document and every file of the chats.
  Future<void> wipe();
}

/// [ChatStore] in the app's private storage, encrypted with a key that never
/// leaves this phone: a backup holds nothing that can be read.
class EncryptedChatStore implements ChatStore {
  /// [directory] and [key] are replaced by tests.
  EncryptedChatStore({
    Future<Directory> Function()? directory,
    Future<String> Function()? key,
    this.others = const [],
  }) : _directory = directory ?? _support,
       _key = key ?? _storedKey;

  final Future<Directory> Function() _directory;
  final Future<String> Function() _key;

  /// Further folders that [wipe] deletes, such as the cache of files.
  final List<Future<Directory> Function()> others;

  final _cipher = AesGcm.with256bits();
  Future<void> _queue = Future<void>.value();

  static const _storage = FlutterSecureStorage(
    iOptions: IOSOptions(
      accessibility: KeychainAccessibility.first_unlock_this_device,
    ),
  );
  static const _keyName = 'chat_key';

  static Future<Directory> _support() async {
    final base = await getApplicationSupportDirectory();
    return Directory('${base.path}/chat');
  }

  static Future<String> _storedKey() async {
    final stored = await _storage.read(key: _keyName);
    if (stored != null) return stored;
    final random = Random.secure();
    final made = base64Encode(List.generate(32, (_) => random.nextInt(256)));
    await _storage.write(key: _keyName, value: made);
    return made;
  }

  Future<SecretKey> _secret() async => SecretKey(base64Decode(await _key()));

  Future<File> _file(String name) async =>
      File('${(await _directory()).path}/$name.bin');

  @override
  Future<Map<String, dynamic>?> read(String name) async {
    await _queue;
    try {
      final file = await _file(name);
      if (!file.existsSync()) return null;
      final box = SecretBox.fromConcatenation(
        await file.readAsBytes(),
        nonceLength: 12,
        macLength: 16,
      );
      final clear = await _cipher.decrypt(box, secretKey: await _secret());
      return jsonDecode(utf8.decode(clear)) as Map<String, dynamic>;
    } on Object {
      // Unreadable, for example after the key was lost: load it again.
      return null;
    }
  }

  @override
  Future<void> write(String name, Map<String, dynamic> document) =>
      _after(() async {
        final box = await _cipher.encrypt(
          utf8.encode(jsonEncode(document)),
          secretKey: await _secret(),
        );
        final file = await _file(name);
        await file.parent.create(recursive: true);
        final part = File('${file.path}.part');
        await part.writeAsBytes(box.concatenation(), flush: true);
        await part.rename(file.path);
      });

  @override
  Future<void> wipe() => _after(() async {
    for (final folder in [_directory, ...others]) {
      final directory = await folder();
      if (directory.existsSync()) await directory.delete(recursive: true);
    }
  });

  /// One change after the other. A change that fails is dropped: the phone
  /// loads again what it lacks.
  Future<void> _after(Future<void> Function() change) =>
      _queue = _queue.then((_) => change()).catchError((Object _) {});
}

/// The cache of downloaded files and of files that wait to be sent. The system
/// never backs it up.
Future<Directory> chatCacheDirectory() async {
  final base = await getApplicationCacheDirectory();
  return Directory('${base.path}/chat');
}

/// The store; tests override it.
final chatStoreProvider = Provider<ChatStore>(
  (ref) => EncryptedChatStore(others: const [chatCacheDirectory]),
);
