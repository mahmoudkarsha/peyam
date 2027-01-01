import 'package:flutter_riverpod/flutter_riverpod.dart';

/// The texts that the phone's system shows of a call, in the app's language.
typedef CallTexts = ({
  String channel,
  String ongoing,
  String recorded,
  String sharing,
  String voice,
  String video,
  String accept,
  String decline,
  String missed,
  String messages,
});

/// Gives the texts. `main()` overrides it with the translations.
final callTextsProvider = Provider<CallTexts Function()>(
  (ref) => throw StateError('main() must override callTextsProvider'),
);
