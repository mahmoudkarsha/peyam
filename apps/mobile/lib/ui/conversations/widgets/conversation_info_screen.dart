import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/routing/routes.dart';
import 'package:mobile/ui/conversations/view_models/conversation_info_view_model.dart';
import 'package:mobile/ui/conversations/view_models/new_group_view_model.dart';
import 'package:mobile/ui/conversations/widgets/people_picker.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/app_screen.dart';
import 'package:mobile/ui/core/ui/async_view.dart';
import 'package:mobile/ui/core/ui/avatar.dart';
import 'package:mobile/ui/core/ui/chat_texts.dart';
import 'package:mobile/ui/core/ui/error_texts.dart';
import 'package:mobile/ui/core/ui/message_view.dart';
import 'package:mobile/shared/files/attachment_source.dart';
import 'package:mobile/ui/core/ui/read_only_scope.dart';

/// Everything about a conversation: its picture, name and members, and the way
/// out.
class ConversationInfoScreen extends ConsumerWidget {
  /// Of the conversation with this ID.
  const ConversationInfoScreen({required this.conversationId, super.key});

  /// Which one.
  final String conversationId;

  /// Does [action] and says what went wrong.
  Future<bool> _try(
    BuildContext context,
    Future<void> Function() action,
  ) async {
    final l10n = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await action();
      return true;
    } on PermissionRefused {
      messenger.showSnackBar(SnackBar(content: Text(l10n.permissionRefused)));
    } on Exception catch (error) {
      messenger.showSnackBar(SnackBar(content: Text(failureText(l10n, error))));
    }
    return false;
  }

  static List<ConversationMember> _adminsFirst(
    List<ConversationMember> members,
  ) => [...members]
    ..sort(
      (a, b) => a.role == b.role
          ? a.person.name.toLowerCase().compareTo(b.person.name.toLowerCase())
          : a.role == ConversationRole.admin
          ? -1
          : 1,
    );

  Future<bool> _sure(BuildContext context, String title, String button) async {
    final l10n = AppLocalizations.of(context);
    final sure = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog.adaptive(
        title: Text(title),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(l10n.cancelButton),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(button),
          ),
        ],
      ),
    );
    return sure ?? false;
  }

  Future<void> _rename(
    BuildContext context,
    WidgetRef ref,
    String current,
  ) async {
    final name = await showDialog<String>(
      context: context,
      builder: (context) => _NameDialog(current),
    );
    if (name == null || name.isEmpty || name == current || !context.mounted) {
      return;
    }
    final actions = ref.read(
      conversationInfoViewModelProvider(conversationId).notifier,
    );
    await _try(context, () => actions.rename(name));
  }

  Future<void> _picture(
    BuildContext context,
    WidgetRef ref,
    Conversation conversation,
  ) async {
    final l10n = AppLocalizations.of(context);
    final actions = ref.read(
      conversationInfoViewModelProvider(conversationId).notifier,
    );
    final choice = await showModalBottomSheet<String>(
      context: context,
      useRootNavigator: true,
      builder: (context) => SafeArea(
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.photo_outlined),
                title: Text(l10n.fromGallery),
                onTap: () => Navigator.pop(context, 'gallery'),
              ),
              ListTile(
                leading: const Icon(Icons.photo_camera_outlined),
                title: Text(l10n.fromCamera),
                onTap: () => Navigator.pop(context, 'camera'),
              ),
              if (conversation.pictureFileId != null)
                ListTile(
                  leading: const Icon(Icons.delete_outline),
                  title: Text(l10n.removePicture),
                  onTap: () => Navigator.pop(context, 'remove'),
                ),
            ],
          ),
        ),
      ),
    );
    if (choice == null || !context.mounted) return;
    await _try(context, () async {
      switch (choice) {
        case 'remove':
          await actions.removePicture();
        case 'camera':
          await actions.changePicture(AttachmentSource.camera);
        default:
          await actions.changePicture(AttachmentSource.gallery);
      }
    });
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final conversation = ref.watch(conversationProvider(conversationId));
    final members = ref.watch(
      conversationInfoViewModelProvider(conversationId),
    );
    final actions = ref.read(
      conversationInfoViewModelProvider(conversationId).notifier,
    );
    if (conversation == null) {
      return AppScreen(
        title: l10n.conversationInfo,
        body: Center(
          child: SingleChildScrollView(child: MessageView.notFound(context)),
        ),
      );
    }
    final isDirect = conversation.type == ConversationType.direct;
    final isChannel = conversation.type == ConversationType.channel;
    final other = conversation.otherMember;
    // Leaving, deleting and removing somebody still work after the plan has
    // ended.
    final isReadOnly = ReadOnlyScope.of(context);
    final canChange = conversation.canManage && !isReadOnly;
    final presence = ref.watch(presenceProvider);
    final ownId = ref.watch(ownIdProvider);
    final profile = other == null
        ? null
        : ref.watch(memberProfileProvider(other.userId)).value;
    final contacts = other == null ? null : ref.watch(contactIdsProvider);
    // Offered to whom isn't one, and when that can't be known.
    final isNewContact =
        contacts != null &&
        !contacts.isLoading &&
        !(contacts.value?.contains(other?.userId) ?? false);

    return AppScreen(
      title: l10n.conversationInfo,
      body: ListView(
        padding: const EdgeInsets.symmetric(vertical: Space.m),
        children: [
          Center(
            child: Avatar(
              name: conversation.title,
              pictureId: conversation.picture,
              radius: 48,
            ),
          ),
          if (canChange)
            Center(
              child: TextButton(
                onPressed: () => _picture(context, ref, conversation),
                child: Text(l10n.changePicture),
              ),
            ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Space.m),
            child: Text(
              conversation.title,
              textAlign: TextAlign.center,
              style: context.texts.headlineSmall,
            ),
          ),
          Text(
            other != null
                ? (other.handle == null ? '' : '@${other.handle}')
                : l10n.memberCount(conversation.memberCount),
            textAlign: TextAlign.center,
          ),
          if (other != null)
            Text(
              presenceText(
                l10n,
                isOnline: presence.online.contains(other.userId),
                lastSeen: presence.lastSeen[other.userId] ?? profile?.lastSeen,
              ),
              textAlign: TextAlign.center,
              style: context.texts.bodySmall,
            ),
          const SizedBox(height: Space.m),
          if (profile?.bio case final bio? when bio.isNotEmpty)
            ListTile(
              leading: const Icon(Icons.info_outline),
              title: Text(l10n.bioLabel),
              subtitle: Text(bio, textDirection: directionOf(bio)),
            ),
          if (canChange)
            ListTile(
              leading: const Icon(Icons.edit_outlined),
              title: Text(l10n.renameButton),
              onTap: () => _rename(context, ref, conversation.title),
            ),
          ListTile(
            leading: const Icon(Icons.download_outlined),
            title: Text(l10n.chatExport),
            onTap: () => _try(context, () => actions.export(conversation)),
          ),
          if (other != null && isNewContact)
            ListTile(
              leading: const Icon(Icons.person_add_alt),
              title: Text(l10n.addContact),
              subtitle: isReadOnly ? Text(l10n.readOnlyHint) : null,
              enabled: !isReadOnly,
              onTap: () async {
                final messenger = ScaffoldMessenger.of(context);
                if (await _try(context, () => actions.addContact(other))) {
                  messenger.showSnackBar(
                    SnackBar(content: Text(l10n.contactAdded)),
                  );
                }
              },
            ),
          if (other != null)
            ListTile(
              leading: const Icon(Icons.waving_hand_outlined),
              title: Text(l10n.poke),
              onTap: () async {
                final messenger = ScaffoldMessenger.of(context);
                final sent = await actions.poke();
                messenger.showSnackBar(
                  SnackBar(
                    content: Text(
                      sent ? l10n.pokeSent : l10n.errorNoConnection,
                    ),
                  ),
                );
              },
            ),
          if (!isDirect) ...[
            const Divider(),
            if (canChange)
              ListTile(
                leading: const Icon(Icons.group_add_outlined),
                title: Text(l10n.addMembers),
                onTap: () => showModalBottomSheet<void>(
                  context: context,
                  useRootNavigator: true,
                  isScrollControlled: true,
                  showDragHandle: true,
                  builder: (context) => _AddMembers(
                    conversationId: conversationId,
                    present: {
                      for (final m in members.value ?? <ConversationMember>[])
                        m.person.userId,
                    },
                  ),
                ),
              ),
            AsyncView<List<ConversationMember>>(
              value: members,
              onRetry: () => ref.invalidate(
                conversationInfoViewModelProvider(conversationId),
              ),
              builder: (context, list) => Column(
                children: [
                  for (final member in _adminsFirst(list))
                    ListTile(
                      leading: Avatar(
                        name: member.person.name,
                        pictureId: member.person.pictureFileId,
                        isOnline: presence.online.contains(
                          member.person.userId,
                        ),
                      ),
                      title: Text(
                        member.person.userId == ownId
                            ? '${member.person.name} (${l10n.callYou})'
                            : member.person.name,
                      ),
                      subtitle: Text(
                        [
                          if (member.person.handle != null)
                            '@${member.person.handle}',
                          if (member.role == ConversationRole.admin) l10n.admin,
                          if (presence.online.contains(member.person.userId))
                            l10n.online,
                        ].join(' · '),
                      ),
                      // Leaving is the way for oneself.
                      trailing:
                          !conversation.canManage ||
                              member.person.userId == ownId
                          ? null
                          : PopupMenuButton<String>(
                              tooltip: l10n.memberActions(member.person.name),
                              onSelected: (value) async {
                                final id = member.person.userId;
                                if (value == 'remove') {
                                  if (await _sure(
                                        context,
                                        l10n.removeMemberConfirm(
                                          member.person.name,
                                        ),
                                        l10n.removeButton,
                                      ) &&
                                      context.mounted) {
                                    await _try(
                                      context,
                                      () => actions.removeMember(id),
                                    );
                                  }
                                } else {
                                  await _try(
                                    context,
                                    () => actions.setRole(
                                      id,
                                      member.role == ConversationRole.admin
                                          ? ConversationRole.member
                                          : ConversationRole.admin,
                                    ),
                                  );
                                }
                              },
                              itemBuilder: (context) => [
                                PopupMenuItem(
                                  value: 'role',
                                  enabled: !isReadOnly,
                                  child: Text(
                                    member.role == ConversationRole.admin
                                        ? l10n.removeAdmin
                                        : l10n.makeAdmin,
                                  ),
                                ),
                                PopupMenuItem(
                                  value: 'remove',
                                  child: Text(l10n.removeButton),
                                ),
                              ],
                            ),
                    ),
                ],
              ),
            ),
            const Divider(),
            ListTile(
              leading: const Icon(Icons.logout),
              title: Text(isChannel ? l10n.leaveChannel : l10n.leaveGroup),
              onTap: () async {
                if (await _sure(context, l10n.leaveConfirm, l10n.leaveButton) &&
                    context.mounted &&
                    await _try(context, actions.leave) &&
                    context.mounted) {
                  context.go(Routes.chats);
                }
              },
            ),
            if (conversation.canManage)
              ListTile(
                leading: Icon(
                  Icons.delete_outline,
                  color: context.colors.error,
                ),
                title: Text(isChannel ? l10n.deleteChannel : l10n.deleteGroup),
                onTap: () async {
                  if (await _sure(
                        context,
                        l10n.deleteConversationConfirm,
                        l10n.deleteButton,
                      ) &&
                      context.mounted &&
                      await _try(context, actions.delete) &&
                      context.mounted) {
                    context.go(Routes.chats);
                  }
                },
              ),
          ],
        ],
      ),
    );
  }
}

class _NameDialog extends StatefulWidget {
  const _NameDialog(this.current);

  final String current;

  @override
  State<_NameDialog> createState() => _NameDialogState();
}

class _NameDialogState extends State<_NameDialog> {
  late final _name = TextEditingController(text: widget.current);

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AlertDialog(
      scrollable: true,
      title: Text(l10n.groupName),
      content: TextField(
        controller: _name,
        autofocus: true,
        maxLength: 80,
        decoration: InputDecoration(labelText: l10n.groupName),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(l10n.cancelButton),
        ),
        TextButton(
          onPressed: () => Navigator.pop(context, _name.text.trim()),
          child: Text(l10n.saveButton),
        ),
      ],
    );
  }
}

class _AddMembers extends ConsumerWidget {
  const _AddMembers({required this.conversationId, required this.present});

  final String conversationId;
  final Set<String> present;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: AsyncView(
        value: ref.watch(peopleViewModelProvider),
        onRetry: () => ref.invalidate(peopleViewModelProvider),
        builder: (context, state) => ListView(
          shrinkWrap: true,
          children: [
            PeoplePicker(state: state, hidden: present),
            Padding(
              padding: const EdgeInsets.all(Space.m),
              child: FilledButton(
                onPressed: state.chosen.isEmpty
                    ? null
                    : () async {
                        final navigator = Navigator.of(context);
                        final messenger = ScaffoldMessenger.of(context);
                        try {
                          await ref
                              .read(peopleViewModelProvider.notifier)
                              .addTo(conversationId);
                          navigator.pop();
                        } on Exception catch (error) {
                          navigator.pop();
                          messenger.showSnackBar(
                            SnackBar(content: Text(failureText(l10n, error))),
                          );
                        }
                      },
                child: Text(l10n.addButton),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
