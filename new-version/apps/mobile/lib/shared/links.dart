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
