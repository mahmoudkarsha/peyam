import 'dart:async';
import 'dart:io';

import 'package:mobile/data/repositories/media/media_repository.dart';
import 'package:mobile/data/services/device_files.dart';
import 'package:mobile/data/services/file_transfer.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/shared/errors/api_error.dart';
import 'package:mobile/shared/files/file_opening.dart';
import 'package:mobile/shared/files/file_types.dart';
import 'package:sdk_api/sdk_api.dart' as api;
import 'package:mobile/shared/files/attachment_source.dart';

/// [MediaRepository] with a cache in the app's own folder, which is never
/// backed up and is deleted at the logout.
class MediaRepositoryLocal implements MediaRepository {
  /// `directory` is the cache of the chats.
  MediaRepositoryLocal({
    required this._settings,
    required this._device,
    required this._transfer,
    required this._directory,
  });

  final api.OrganizationSettingsApi _settings;
  final DeviceFiles _device;
  final FileTransfer _transfer;
  final Future<Directory> Function() _directory;
  final _loading = <String, Future<String>>{};
  var _count = 0;

  @override
  Future<List<Attachment>> pick(AttachmentSource source) async {
    final picked = await _device.pick(source);
    final base = await _directory();
    final attachments = <Attachment>[];
    for (final file in picked) {
      final name = safeName(file.name);
      // A copy of its own: the phone may delete what it handed over, and the
      // message may wait for days.
      final folder = '${DateTime.now().microsecondsSinceEpoch}-${_count++}';
      final path = '${base.path}/pending/$folder/$name';
      await File(path).parent.create(recursive: true);
      await File(file.path).copy(path);
      attachments.add(
        Attachment(
          path: path,
          name: name,
          contentType: contentTypeOf(name),
          sizeBytes: await File(path).length(),
        ),
      );
    }
    return attachments;
  }

  @override
  Future<int?> uploadLimit() async {
    try {
      return (await _settings.getOrganizationSettings())
          .data!
          .maxUploadSizeBytes;
    } on ApiError {
      return null;
    }
  }

  /// Loads a file once, also when several places ask for it at the same time.
  Future<String> _cached(
    String name,
    Future<String> Function() link, [
    void Function(double part)? onProgress,
  ]) => _loading[name] ??= () async {
    try {
      final path = '${(await _directory()).path}/$name';
      if (!File(path).existsSync()) {
        await _transfer.download(await link(), path, onProgress: onProgress);
      }
      return path;
    } finally {
      // The next one looks at the disk again, which a logout empties. What is
      // removed is this download itself: whoever asked for it gets its failure.
      unawaited(_loading.remove(name));
    }
  }();

  @override
  Future<String> picture(String fileId, {bool isSmall = false}) => _cached(
    'pictures/${safeName(fileId)}-${isSmall ? 'small' : 'large'}',
    () => _transfer.contentLink(fileId, size: isSmall ? 'SMALL' : 'LARGE'),
  );

  @override
  Future<String> link(String fileId) => _transfer.contentLink(fileId);

  @override
  Future<String> download(
    FileRef file, {
    void Function(double part)? onProgress,
  }) => _cached(
    'files/${safeName(file.id)}/${safeName(file.name)}',
    () => _transfer.downloadLink(file.id),
    onProgress,
  );

  @override
  Future<FileOpening> open(String path, String contentType) =>
      _device.open(path, contentType);

  @override
  Future<void> share(FileRef file) async =>
      _device.share(await download(file), safeName(file.name));

  @override
  Future<bool> save(FileRef file) async =>
      _device.save(await download(file), safeName(file.name));

  @override
  Future<bool> saveText(String name, String content) async {
    final file = File('${(await _directory()).path}/export/${safeName(name)}');
    await file.parent.create(recursive: true);
    try {
      await file.writeAsString(content);
      return await _device.save(file.path, safeName(name));
    } finally {
      if (file.existsSync()) await file.delete();
    }
  }
}
