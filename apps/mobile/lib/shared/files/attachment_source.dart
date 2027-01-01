/// Where a new attachment comes from.
enum AttachmentSource {
  /// A photo taken now.
  camera,

  /// Photos and videos of the phone.
  gallery,

  /// Any file.
  files,
}

/// The person said no to a permission, such as the camera or microphone.
class PermissionRefused implements Exception {
  /// Says which one was refused.
  const PermissionRefused();
}
