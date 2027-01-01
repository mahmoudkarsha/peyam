import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mobile/shared/files/file_opening.dart';
import 'package:open_filex/open_filex.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:share_plus/share_plus.dart';
import 'package:mobile/shared/files/attachment_source.dart';

/// A file that the phone handed over.
typedef PickedFile = ({String path, String name});

/// The camera, the gallery, the file chooser and the share sheet of the phone.
class DeviceFiles {
  /// Asks for a permission only when the person picks something that needs it.
  Future<List<PickedFile>> pick(AttachmentSource source) async {
    final picker = ImagePicker();
    try {
      switch (source) {
        case AttachmentSource.camera:
          // The app declares the camera for video calls, so Android refuses the
          // system's camera until the person allowed it to the app.
          if (Platform.isAndroid &&
              !(await Permission.camera.request()).isGranted) {
            throw const PermissionRefused();
          }
          final photo = await picker.pickImage(
            source: ImageSource.camera,
            imageQuality: 85,
          );
          return [if (photo != null) (path: photo.path, name: photo.name)];
        case AttachmentSource.gallery:
          final media = await picker.pickMultipleMedia(
            imageQuality: 85,
            limit: 10,
          );
          return [for (final m in media) (path: m.path, name: m.name)];
        case AttachmentSource.files:
          final files = await FilePicker.pickFiles();
          return [
            for (final f in files)
              if (f.path case final path?) (path: path, name: f.name),
          ];
      }
    } on PlatformException catch (error) {
      if (error.code.contains('denied') || error.code.contains('restricted')) {
        throw const PermissionRefused();
      }
      rethrow;
    }
  }

  /// Shows the file in an app of the phone that reads its kind.
  Future<FileOpening> open(String path, String contentType) async {
    final result = await OpenFilex.open(
      path,
      // Without a kind the end of the name says it.
      type: contentType == 'application/octet-stream' ? null : contentType,
    );
    return switch (result.type) {
      ResultType.done => FileOpening.opened,
      ResultType.noAppToOpen => FileOpening.noApp,
      _ => FileOpening.failed,
    };
  }

  /// Opens the share sheet.
  Future<void> share(String path, String name) => SharePlus.instance.share(
    ShareParams(files: [XFile(path)], fileNameOverrides: [name]),
  );

  /// Lets the person choose where to save it; false when they didn't.
  Future<bool> save(String path, String name) async {
    final saved = await FilePicker.saveFileFromStream(
      fileName: name,
      data: File(path).openRead().map(Uint8List.fromList),
    );
    return saved != null;
  }
}

/// The device's files; tests override it.
final deviceFilesProvider = Provider<DeviceFiles>((ref) => DeviceFiles());
