import 'package:mobile/data/repositories/media/media_repository.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/shared/files/attachment_source.dart';

/// Files in memory.
class MediaRepositoryFake implements MediaRepository {
  /// What was called, in order.
  final calls = <String>[];

  /// Thrown by [pick], when set.
  Exception? failure;

  /// What the person chooses.
  List<Attachment> chosen = const [];

  /// The largest file.
  int? limit;

  @override
  Future<List<Attachment>> pick(AttachmentSource source) async {
    calls.add('pick ${source.name}');
    if (failure case final failure?) throw failure;
    return chosen;
  }

  @override
  Future<int?> uploadLimit() async => limit;

  @override
  Future<String> picture(String fileId, {bool isSmall = false}) async =>
      'missing/$fileId';

  @override
  Future<String> link(String fileId) async => 'https://files.example/$fileId';

  @override
  Future<String> download(FileRef file) async => 'missing/${file.id}';

  @override
  Future<void> share(FileRef file) async => calls.add('share ${file.id}');

  @override
  Future<bool> save(FileRef file) async {
    calls.add('save ${file.id}');
    return true;
  }

  /// What [saveText] got last.
  String? savedText;

  @override
  Future<bool> saveText(String name, String content) async {
    calls.add('saveText $name');
    savedText = content;
    return true;
  }
}
