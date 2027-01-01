import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/services/chat_store.dart';

void main() {
  late Directory folder;

  setUp(() => folder = Directory.systemTemp.createTempSync('chat'));
  tearDown(() {
    if (folder.existsSync()) folder.deleteSync(recursive: true);
  });

  EncryptedChatStore store(int key) => EncryptedChatStore(
    directory: () async => Directory('${folder.path}/chat'),
    key: () async => base64Encode(List.filled(32, key)),
  );

  test('a document is encrypted and wiped', () async {
    await store(1).write('a', {'text': 'a secret text'});

    final bytes = File('${folder.path}/chat/a.bin').readAsBytesSync();
    expect(latin1.decode(bytes), isNot(contains('secret')));
    expect(await store(1).read('a'), {'text': 'a secret text'});
    // Another phone's key reads nothing.
    expect(await store(2).read('a'), isNull);

    await store(1).wipe();

    expect(await store(1).read('a'), isNull);
    expect(Directory('${folder.path}/chat').existsSync(), isFalse);
  });
}
