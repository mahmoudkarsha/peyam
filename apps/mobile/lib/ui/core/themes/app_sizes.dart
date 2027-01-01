/// The space between things. The same in light and dark, so these are constants
/// and not part of the theme.
abstract final class Space {
  /// 4: between an icon and its word.
  static const double xs = 4;

  /// 8: between things that belong together.
  static const double s = 8;

  /// 16: around a screen, and between fields.
  static const double m = 16;

  /// 24: between blocks.
  static const double l = 24;

  /// 32: around something that stands alone, such as an empty state.
  static const double xl = 32;
}

/// Sizes that several screens must agree on.
abstract final class Sizes {
  /// How round buttons and fields are.
  static const double corner = 10;

  /// How round cards are.
  static const double cardCorner = 14;

  /// The smallest thing a finger can hit (FLUTTER-A11Y-02).
  static const double touchTarget = 48;

  /// From this width on, the window has room for a rail next to the content.
  /// Below it is a phone.
  static const double wideWindow = 600;

  /// The widest that content gets. Longer lines are hard to read.
  static const double contentWidth = 840;

  /// The widest that a form gets.
  static const double formWidth = 480;
}
