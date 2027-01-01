import 'package:mobile/data/services/chat_store.dart';

/// The phone's documents in memory.
class ChatStoreFake implements ChatStore {
  /// The documents.
  final documents = <String, Map<String, dynamic>>{};

  /// How often everything was deleted.
  int wiped = 0;

  @override
  Future<Map<String, dynamic>?> read(String name) async => documents[name];

  @override
  Future<void> write(String name, Map<String, dynamic> document) async =>
      documents[name] = document;

  @override
  Future<void> wipe() async {
    wiped++;
    documents.clear();
  }
}
