import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile/data/repositories/media/media_repository_local.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/chat_store.dart';
import 'package:mobile/data/services/device_files.dart';
import 'package:mobile/data/services/file_transfer.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/shared/files/attachment_source.dart';
import 'package:mobile/shared/files/file_opening.dart';

/// Files: choosing them, showing pictures, downloading, saving and sharing.
abstract interface class MediaRepository {
  /// Lets the person choose. Throws [PermissionRefused].
  Future<List<Attachment>> pick(AttachmentSource source);

  /// The largest file that the organization takes, if it is known.
  Future<int?> uploadLimit();

  /// A picture as a file on the phone, loaded once. Throws an `ApiError`.
  Future<String> picture(String fileId, {bool isSmall = false});

  /// A link that a player can read for a few minutes. Throws an `ApiError`.
  Future<String> link(String fileId);

  /// The file on the phone, loaded once. Throws an `ApiError`.
  Future<String> download(
    FileRef file, {
    void Function(double part)? onProgress,
  });

  /// Shows a file of the phone, as [download] gave it, in another app.
  Future<FileOpening> open(String path, String contentType);

  /// Opens the share sheet.
  Future<void> share(FileRef file);

  /// Saves where the person chooses; false when they didn't.
  Future<bool> save(FileRef file);

  /// Saves a text that the app wrote, such as an export, where the person
  /// chooses; false when they didn't. No copy stays in the app.
  Future<bool> saveText(String name, String content);
}

/// The media repository.
final mediaRepositoryProvider = Provider<MediaRepository>((ref) {
  final sdk = ref.watch(apiClientProvider).sdk;
  return MediaRepositoryLocal(
    settings: sdk.getOrganizationSettingsApi(),
    device: ref.watch(deviceFilesProvider),
    transfer: ref.watch(fileTransferProvider),
    directory: chatCacheDirectory,
  );
});
