import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/routing/routes.dart';
import 'package:mobile/ui/conversations/view_models/conversations_view_model.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/avatar.dart';
import 'package:mobile/ui/core/ui/chat_texts.dart';
import 'package:mobile/ui/core/ui/message_view.dart';
import 'package:mobile/ui/core/ui/read_only_scope.dart';

/// The list of conversations.
class ConversationsScreen extends ConsumerWidget {
  /// A part of the app's bar.
  const ConversationsScreen({super.key});

  Future<void> _new(BuildContext context, {required bool createsGroups}) async {
    final l10n = AppLocalizations.of(context);
    final to = await showModalBottomSheet<String>(
      context: context,
      useRootNavigator: true,
      builder: (context) => SafeArea(
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (final (icon, label, path) in [
                (Icons.person_outline, l10n.newChat, Routes.contacts),
                if (createsGroups) ...[
                  (Icons.group_outlined, l10n.newGroup, Routes.newGroup),
                  (
                    Icons.campaign_outlined,
                    l10n.newChannel,
                    '${Routes.newGroup}?type=channel',
                  ),
                ],
              ])
                ListTile(
                  leading: Icon(icon),
                  title: Text(label),
                  onTap: () => Navigator.pop(context, path),
                ),
            ],
          ),
        ),
      ),
    );
    if (to == null || !context.mounted) return;
    context.go(to);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final state = ref.watch(conversationsViewModelProvider);
    final actions = ref.read(conversationsViewModelProvider.notifier);
    final chat = state.chat;
    final shown = state.shown;
    final isReadOnly = ReadOnlyScope.of(context);

    return AppScreen(
      title: l10n.navChats,
      actions: [
        IconButton(
          tooltip: isReadOnly
              ? '${l10n.newConversation}. ${l10n.readOnlyHint}'
              : l10n.newConversation,
          icon: const Icon(Icons.edit_square),
          onPressed: isReadOnly
              ? null
              : () => _new(context, createsGroups: state.createsGroups),
        ),
      ],
      body: Column(
        children: [
          if (!chat.isConnected && chat.isLoaded)
            Semantics(
              liveRegion: true,
              child: Container(
                width: double.infinity,
                color: context.colors.surfaceContainerHigh,
                padding: const EdgeInsets.all(Space.s),
                child: Text(
                  l10n.connecting,
                  textAlign: TextAlign.center,
                  style: context.texts.bodySmall,
                ),
              ),
            ),
          if (chat.conversations.isNotEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(
                Space.m,
                Space.s,
                Space.m,
                Space.s,
              ),
              child: TextField(
                onChanged: actions.search,
                decoration: InputDecoration(
                  hintText: l10n.searchHint,
                  prefixIcon: const Icon(Icons.search),
                  isDense: true,
                ),
              ),
            ),
          Expanded(
            child: switch (null) {
              _ when !chat.isLoaded && chat.loadFailed => Center(
                child: SingleChildScrollView(
                  child: MessageView.loadFailed(
                    context,
                    onRetry: actions.refresh,
                  ),
                ),
              ),
              _ when !chat.isLoaded => const LoadingView(),
              _ when shown.isEmpty => Center(
                child: SingleChildScrollView(
                  child: MessageView(
                    icon: Icons.chat_bubble_outline,
                    text: state.query.isEmpty
                        ? l10n.chatsEmpty
                        : l10n.searchNothing,
                  ),
                ),
              ),
              _ => RefreshIndicator(
                onRefresh: actions.refresh,
                child: ListView.builder(
                  itemCount: shown.length,
                  itemBuilder: (context, index) => _ConversationTile(
                    conversation: shown[index],
                    userId: state.userId,
                    isOnline: state.isOnline(shown[index]),
                    hasFailed: state.hasFailed(shown[index]),
                    typing: chat.typing[shown[index].id] ?? const [],
                  ),
                ),
              ),
            },
          ),
        ],
      ),
    );
  }
}

class _ConversationTile extends StatelessWidget {
  const _ConversationTile({
    required this.conversation,
    required this.userId,
    required this.isOnline,
    required this.hasFailed,
    required this.typing,
  });

  final Conversation conversation;
  final String userId;
  final bool isOnline;
  final bool hasFailed;
  final List<Person> typing;

  /// Who wrote it, before the text: oneself, and in a group the first name.
  /// A call and a deleted message say enough.
  String _writer(AppLocalizations l10n, Message message) {
    if (message.isDeleted || message.call != null) return '';
    if (message.sender.userId == userId) return '${l10n.callYou}: ';
    if (conversation.type == ConversationType.direct) return '';
    return '${message.sender.name.split(' ').first}: ';
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final last = conversation.lastMessage;
    final unread = conversation.unreadCount;
    final preview = typing.isNotEmpty
        ? l10n.typingOne(typing.first.name)
        : last == null
        ? l10n.noMessages
        : '${_writer(l10n, last)}${previewOf(l10n, last, userId: userId)}';
    return MergeSemantics(
      child: ListTile(
        leading: Avatar(
          name: conversation.title,
          pictureId: conversation.picture,
          isOnline: isOnline,
        ),
        title: Row(
          spacing: Space.xs,
          children: [
            if (conversation.type != ConversationType.direct)
              Icon(
                conversation.type == ConversationType.channel
                    ? Icons.campaign_outlined
                    : Icons.group_outlined,
                size: 16,
                semanticLabel: conversation.type == ConversationType.channel
                    ? l10n.channel
                    : l10n.group,
              ),
            Expanded(
              child: Text(
                conversation.title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
        subtitle: Row(
          spacing: Space.xs,
          children: [
            if (hasFailed)
              Icon(
                Icons.error_outline,
                size: 16,
                color: context.colors.error,
                semanticLabel: l10n.messageNotSent,
              ),
            Expanded(
              child: Text(
                isOnline ? '$preview\u2068\u2069' : preview,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                semanticsLabel: isOnline ? '${l10n.online}. $preview' : null,
              ),
            ),
          ],
        ),
        trailing: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 96),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Flexible(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    formatListMoment(context, conversation.lastActivityAt),
                    style: context.texts.bodySmall,
                  ),
                ),
              ),
              if (unread > 0)
                Flexible(
                  child: Badge(
                    label: Text(
                      unread > 99 ? '99+' : '$unread',
                      semanticsLabel: l10n.unreadCount(unread),
                    ),
                    backgroundColor: context.colors.primary,
                    textColor: context.colors.onPrimary,
                  ),
                ),
            ],
          ),
        ),
        onTap: () => context.go(Routes.conversation(conversation.id)),
      ),
    );
  }
}
