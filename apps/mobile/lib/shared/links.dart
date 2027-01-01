/// The screen that a pasted link from one of our emails leads to, or null when
/// it is no such link. The same addresses as the web app's.
String? routeOfLink(String link) {
  final uri = Uri.tryParse(link.trim());
  if (uri == null) return null;
  final parts = uri.pathSegments;
  bool isToken(String? token) =>
      token != null && RegExp(r'^[A-Za-z0-9_-]{16,}$').hasMatch(token);

  final invite = uri.queryParameters['invite'];
  if (parts.lastOrNull == 'sign-up' && isToken(invite)) {
    return '/sign-up?invite=$invite';
  }
  final reset = uri.queryParameters['token'];
  if (parts.lastOrNull == 'reset-password' && isToken(reset)) {
    return '/reset-password?token=$reset';
  }
  if (parts.length >= 2) {
    final kind = parts[parts.length - 2];
    final token = parts.last;
    if (!isToken(token)) return null;
    if (kind == 'invite') return '/invite/$token';
    // The login's own link in the email, which leads on to the web app.
    if (kind == 'reset-password') return '/reset-password?token=$token';
  }
  return null;
}

/// The links that a text of a person may open.
final _textLink = RegExp(
  r'(https?://[^\s<>"]+|mailto:[^\s<>"]+)',
  caseSensitive: false,
);

/// A part of a text; `link` is set when it may be opened.
typedef TextPart = ({String text, Uri? link});

/// Cuts a text at its links. Only `http`, `https` and `mailto` ever open.
List<TextPart> linkParts(String text) {
  final parts = <TextPart>[];
  var last = 0;
  for (final match in _textLink.allMatches(text)) {
    final link = match.group(0)!.replaceFirst(RegExp(r'[.,;:!?)\]]+$'), '');
    final uri = Uri.tryParse(link);
    if (uri == null ||
        !const {'http', 'https', 'mailto'}.contains(uri.scheme)) {
      continue;
    }
    if (match.start > last) {
      parts.add((text: text.substring(last, match.start), link: null));
    }
    parts.add((text: link, link: uri));
    last = match.start + link.length;
  }
  if (last < text.length) {
    parts.add((text: text.substring(last), link: null));
  }
  return parts;
}
