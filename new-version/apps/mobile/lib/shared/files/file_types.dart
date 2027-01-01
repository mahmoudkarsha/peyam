/// The types that the API takes (`createFile`), by the end of the name. The
/// content decides at the API; this is what the app says before.
const _types = {
  'png': 'image/png',
  'jpg': 'image/jpeg',
  'jpeg': 'image/jpeg',
  'gif': 'image/gif',
  'webp': 'image/webp',
  'avif': 'image/avif',
  'pdf': 'application/pdf',
  'txt': 'text/plain',
  'mp4': 'video/mp4',
  'webm': 'video/webm',
  'mov': 'video/quicktime',
  'mp3': 'audio/mpeg',
  'ogg': 'audio/ogg',
  'm4a': 'audio/mp4',
  'wav': 'audio/wav',
  'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'docx':
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'zip': 'application/zip',
  'rar': 'application/vnd.rar',
  '7z': 'application/x-7z-compressed',
};

/// What a file with this name is.
String contentTypeOf(String name) =>
    _types[name.split('.').last.toLowerCase()] ?? 'application/octet-stream';

/// A file name that stays inside its folder, whatever the sender called it.
String safeName(String name) {
  final clean = name
      .replaceAll(RegExp(r'[\x00-\x1f/\\:*?"<>|]'), '_')
      .replaceFirst(RegExp(r'^\.+'), '_');
  if (clean.isEmpty) return 'file';
  return clean.length <= 100 ? clean : clean.substring(clean.length - 100);
}
