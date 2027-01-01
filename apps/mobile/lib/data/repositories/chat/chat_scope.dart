import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Whose chats are shown: one person in one organization. Everything of the
/// chats is made anew when it changes, so nothing of another one stays.
typedef ChatScope = ({String userId, String organizationId});

/// Holds the scope; the app's wiring sets it from the session.
class ChatScopeNotifier extends Notifier<ChatScope?> {
  @override
  ChatScope? build() => null;

  /// Null while nobody is signed in to an organization.
  void set(ChatScope? scope) => state = scope;
}

/// The scope of the chats.
final chatScopeProvider = NotifierProvider<ChatScopeNotifier, ChatScope?>(
  ChatScopeNotifier.new,
);
