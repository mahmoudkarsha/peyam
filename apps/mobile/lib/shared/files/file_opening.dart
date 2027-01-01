/// What came of opening a file in another app of the phone.
enum FileOpening {
  /// It is shown.
  opened,

  /// No app of the phone reads this kind of file.
  noApp,

  /// It couldn't be opened.
  failed,
}
