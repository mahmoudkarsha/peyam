import 'dart:convert';
import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../core/i18n.dart';
import '../core/models.dart';
import '../state/chat.dart';
import '../state/session.dart';
import '../state/theme_mode.dart';
import 'common.dart';
import 'theme.dart';

/// Titled group of rows on a card, as the web's settings sections.
class SectionCard extends StatelessWidget {
  const SectionCard({super.key, this.title, required this.children, this.padding = const EdgeInsets.symmetric(vertical: 4)});
  final String? title;
  final List<Widget> children;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (title != null)
        Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(4, 16, 4, 8),
          child: Text(title!, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: c.mutedForeground)),
        ),
      Card(child: Padding(padding: padding, child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children))),
    ]);
  }
}

/// Pick members from local contacts or by verifying a handle.
class MemberPicker extends ConsumerStatefulWidget {
  const MemberPicker({super.key, required this.selected, required this.onChanged, this.exclude = const {}});
  final Set<String> selected;
  final ValueChanged<Set<String>> onChanged;
  final Set<String> exclude;
  @override
  ConsumerState<MemberPicker> createState() => _MemberPickerState();
}

class _MemberPickerState extends ConsumerState<MemberPicker> {
  final _handle = TextEditingController();
  String? _error;

  Future<void> _add() async {
    final t = ref.read(tProvider);
    try {
      final chat = ref.read(chatProvider.notifier);
      final p = await chat.verifyHandle(_handle.text);
      await chat.addContact(p);
      _handle.clear();
      if (!widget.exclude.contains(p.userId)) widget.onChanged({...widget.selected, p.userId});
      setState(() => _error = null);
    } catch (e) {
      setState(() => _error = errorText(e, t));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final state = ref.watch(chatProvider);
    final ids = {...state.contacts.map((c) => c.userId), ...widget.selected}..removeAll(widget.exclude);
    final people = ids.map((id) => (id, state.members[id]?.name ?? state.contacts.where((c) => c.userId == id).firstOrNull?.name ?? id)).toList()
      ..sort((a, b) => a.$2.compareTo(b.$2));
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(
          child: TextField(
            controller: _handle,
            decoration: InputDecoration(hintText: t('contacts.addPlaceholder'), prefixIcon: const Icon(LucideIcons.atSign, size: 16), errorText: _error),
            onSubmitted: (_) => _add(),
          ),
        ),
        const SizedBox(width: 8),
        IconButton(style: filledIconStyle(context, size: 42), tooltip: t('contacts.add'), icon: const Icon(LucideIcons.userPlus, size: 18), onPressed: _add),
      ]),
      const SizedBox(height: 8),
      if (people.isEmpty) Padding(padding: const EdgeInsets.all(12), child: Text(t('contacts.empty'), style: Theme.of(context).textTheme.bodySmall)),
      for (final (id, name) in people)
        CheckboxListTile(
          contentPadding: const EdgeInsets.symmetric(horizontal: 4),
          value: widget.selected.contains(id),
          onChanged: (v) => widget.onChanged(v == true ? {...widget.selected, id} : ({...widget.selected}..remove(id))),
          secondary: Avatar(name: name, url: state.members[id]?.image, seed: id, size: 36),
          title: Text(name),
          subtitle: state.members[id]?.handle == null ? null : Text(atHandle(state.members[id]!.handle)),
        ),
      Padding(
        padding: const EdgeInsets.only(top: 4),
        child: Text(t('groups.selected', {'count': widget.selected.length}), style: Theme.of(context).textTheme.bodySmall),
      ),
    ]);
  }
}

class NewGroupScreen extends ConsumerStatefulWidget {
  const NewGroupScreen({super.key, required this.type});
  final String type; // group | channel
  @override
  ConsumerState<NewGroupScreen> createState() => _NewGroupState();
}

class _NewGroupState extends ConsumerState<NewGroupScreen> {
  final _name = TextEditingController();
  Set<String> _members = {};
  bool _busy = false;

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    return Scaffold(
      appBar: AppBar(leading: const AppBackButton(), title: Text(widget.type == 'channel' ? t('chat.newChannel') : t('chat.newGroup'))),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        TextField(
          key: const Key('group-name'),
          controller: _name,
          maxLength: 80,
          decoration: InputDecoration(labelText: t('groups.name'), helperText: widget.type == 'channel' ? t('groups.channelHint') : null),
          onChanged: (_) => setState(() {}),
        ),
        SectionCard(
          title: t('groups.members'),
          padding: const EdgeInsets.all(12),
          children: [MemberPicker(selected: _members, onChanged: (s) => setState(() => _members = s))],
        ),
      ]),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: FilledButton(
            key: const Key('create-group'),
            onPressed: _busy || _name.text.trim().isEmpty
                ? null
                : () async {
                    setState(() => _busy = true);
                    try {
                      final c = await ref.read(chatProvider.notifier).createGroup(widget.type, _name.text.trim(), _members.toList());
                      if (context.mounted) context.pushReplacement('/chat/${c.id}');
                    } catch (e) {
                      if (context.mounted) showError(context, e, t);
                    } finally {
                      if (mounted) setState(() => _busy = false);
                    }
                  },
            child: Text(t('common.create')),
          ),
        ),
      ),
    );
  }
}

class ConversationInfoScreen extends ConsumerWidget {
  const ConversationInfoScreen({super.key, required this.conversationId});
  final String conversationId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final conv = ref.watch(chatProvider.select((s) => s.conversations[conversationId]));
    if (conv == null) return Scaffold(appBar: AppBar(leading: const AppBackButton()));
    return Scaffold(
      appBar: AppBar(
        leading: const AppBackButton(),
        title: Text(conv.isDirect ? t('chat.contactInfo') : conv.type == 'channel' ? t('groups.channelInfo') : t('groups.groupInfo')),
      ),
      body: conv.isDirect ? _DirectInfo(conv: conv) : _GroupInfo(conv: conv),
    );
  }
}

/// Downloads the whole conversation as JSON (same format as the web's export) and lets the
/// user choose where to save it.
Future<void> exportConversation(BuildContext context, WidgetRef ref, Conversation conv) async {
  final t = ref.read(tProvider);
  final api = ref.read(sessionProvider).api!;
  final me = ref.read(sessionProvider).me!.userId;
  final members = ref.read(chatProvider).members;
  final title = conversationTitle(conv, me, members, t);
  final all = <Message>[];
  int? beforeSeq;
  while (true) {
    final page = await api.get<List<dynamic>>('/conversations/${conv.id}/messages', query: {'limit': 200, 'beforeSeq': ?beforeSeq});
    final msgs = page.map((e) => Message.fromJson(e as Map<String, dynamic>)).toList();
    all.insertAll(0, msgs);
    if (msgs.length < 200) break;
    beforeSeq = msgs.first.seq;
  }
  final data = {
    'exportedAt': DateTime.now().toUtc().toIso8601String(),
    'conversation': {'id': conv.id, 'type': conv.type, 'title': title},
    'messages': [
      for (final m in all)
        {
          'at': m.createdAt.toUtc().toIso8601String(),
          'from': members[m.senderId]?.name ?? m.senderId,
          'type': m.type,
          'text': m.text,
          'file': m.file?.name,
          'deleted': m.deleted,
          'edited': m.editedAt != null,
        },
    ],
  };
  final safe = title.replaceAll(RegExp(r'[^\p{L}\p{N}._-]+', unicode: true), '_');
  final day = DateTime.now().toIso8601String().substring(0, 10);
  final bytes = Uint8List.fromList(utf8.encode(const JsonEncoder.withIndent('  ').convert(data)));
  final saved = await FilePicker.saveFile(
    fileName: '${safe.isEmpty ? 'chat' : safe}-$day.json',
    bytes: bytes,
    mimeType: 'application/json',
    dialogTitle: t('chat.export'),
  );
  if (saved != null && context.mounted) showInfo(context, t('chat.export'));
}

class _ExportTile extends ConsumerStatefulWidget {
  const _ExportTile({required this.conv});
  final Conversation conv;
  @override
  ConsumerState<_ExportTile> createState() => _ExportTileState();
}

class _ExportTileState extends ConsumerState<_ExportTile> {
  bool _busy = false;

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    return ListTile(
      key: const Key('export-chat'),
      leading: _busy ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(LucideIcons.download, size: 20),
      title: Text(t('chat.export')),
      onTap: _busy
          ? null
          : () async {
              setState(() => _busy = true);
              try {
                await exportConversation(context, ref, widget.conv);
              } catch (e) {
                if (context.mounted) showError(context, e, t);
              } finally {
                if (mounted) setState(() => _busy = false);
              }
            },
    );
  }
}

class _DirectInfo extends ConsumerWidget {
  const _DirectInfo({required this.conv});
  final Conversation conv;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final c = AppColors.of(context);
    final me = ref.watch(sessionProvider.select((s) => s.me!.userId));
    final peer = conv.peerId(me)!;
    final p = ref.watch(chatProvider.select((s) => s.members[peer]));
    final presence = ref.watch(chatProvider.select((s) => s.presence[peer]));
    final isContact = ref.watch(chatProvider.select((s) => s.contacts.any((c) => c.userId == peer)));
    return ListView(padding: const EdgeInsets.fromLTRB(16, 24, 16, 24), children: [
      Center(child: Avatar(name: p?.name ?? '?', url: p?.image, seed: peer, size: 104, online: presence?.online ?? false)),
      const SizedBox(height: 14),
      Text(p?.name ?? '', textAlign: TextAlign.center, style: Theme.of(context).textTheme.headlineSmall),
      if (p?.handle != null) Text(atHandle(p!.handle), textAlign: TextAlign.center, style: TextStyle(color: c.mutedForeground)),
      const SizedBox(height: 2),
      Text(lastSeenLabel(presence, t), textAlign: TextAlign.center, style: TextStyle(fontSize: 13, color: presence?.online == true ? c.success : c.mutedForeground)),
      if (p?.bio != null)
        SectionCard(
          title: t('profile.bio'),
          padding: const EdgeInsets.all(14),
          children: [Text(p!.bio!)],
        ),
      SectionCard(children: [
        ListTile(
          key: const Key('poke'),
          leading: const Icon(LucideIcons.bellRing, size: 20),
          title: Text(t('chat.poke')),
          onTap: () async {
            try {
              await ref.read(chatProvider.notifier).poke(conv.id);
              if (context.mounted) showInfo(context, t('chat.pokeSent'));
            } catch (e) {
              if (context.mounted) showError(context, e, t);
            }
          },
        ),
        if (!isContact && p != null)
          ListTile(
            leading: const Icon(LucideIcons.userPlus, size: 20),
            title: Text(t('contacts.add')),
            onTap: () async {
              await ref.read(chatProvider.notifier).addContact(p);
              if (context.mounted) showInfo(context, t('contacts.added', {'name': p.name}));
            },
          ),
        _ExportTile(conv: conv),
      ]),
    ]);
  }
}

class _GroupInfo extends ConsumerStatefulWidget {
  const _GroupInfo({required this.conv});
  final Conversation conv;
  @override
  ConsumerState<_GroupInfo> createState() => _GroupInfoState();
}

class _GroupInfoState extends ConsumerState<_GroupInfo> {
  late final _name = TextEditingController(text: widget.conv.name ?? '');

  Future<void> _run(Future<dynamic> Function() fn) async {
    try {
      final res = await fn();
      if (res is Map<String, dynamic>) ref.read(chatProvider.notifier).upsertConversation(Conversation.fromJson(res));
    } catch (e) {
      if (mounted) showError(context, e, ref.read(tProvider));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final c = AppColors.of(context);
    final api = ref.watch(sessionProvider.select((s) => s.api))!;
    final me = ref.watch(sessionProvider.select((s) => s.me!.userId));
    final members = ref.watch(chatProvider.select((s) => s.members));
    final presence = ref.watch(chatProvider.select((s) => s.presence));
    final conv = ref.watch(chatProvider.select((s) => s.conversations[widget.conv.id])) ?? widget.conv;
    final isAdmin = conv.myRole == 'admin';
    final sorted = [...conv.members]..sort((a, b) => a.role == b.role ? (members[a.userId]?.name ?? '').compareTo(members[b.userId]?.name ?? '') : (a.role == 'admin' ? -1 : 1));

    return ListView(padding: const EdgeInsets.fromLTRB(16, 20, 16, 24), children: [
      Center(
        child: GestureDetector(
          onTap: !isAdmin
              ? null
              : () async {
                  final x = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 85, maxWidth: 800);
                  if (x == null) return;
                  await _run(() async {
                    final f = await api.upload(x.path, x.name, purpose: 'conversation-avatar');
                    return api.patch<Map<String, dynamic>>('/conversations/${conv.id}', body: {'avatarFileId': f['fileId']});
                  });
                },
          child: Stack(children: [
            Avatar(name: conv.name ?? '', url: conv.avatarFileId == null ? null : '/api/files/${conv.avatarFileId}', seed: conv.id, size: 96, icon: conversationIcon(conv)),
            if (isAdmin) const PositionedDirectional(end: 0, bottom: 0, child: _CameraBadge()),
          ]),
        ),
      ),
      const SizedBox(height: 12),
      if (isAdmin)
        TextField(
          controller: _name,
          textAlign: TextAlign.center,
          decoration: InputDecoration(
            labelText: t('groups.name'),
            suffixIcon: IconButton(
              icon: const Icon(LucideIcons.check, size: 18),
              onPressed: () => _run(() => api.patch<Map<String, dynamic>>('/conversations/${conv.id}', body: {'name': _name.text.trim()})),
            ),
          ),
        )
      else
        Text(conv.name ?? '', textAlign: TextAlign.center, style: Theme.of(context).textTheme.headlineSmall),
      const SizedBox(height: 4),
      Text(t(conv.type == 'channel' ? 'chat.subscribers' : 'chat.members', {'count': conv.memberCount}),
          textAlign: TextAlign.center, style: TextStyle(color: c.mutedForeground, fontSize: 13)),
      SectionCard(
        title: t('groups.members'),
        children: [
          if (isAdmin)
            ListTile(
              leading: Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(color: c.accent, shape: BoxShape.circle),
                child: Icon(LucideIcons.userPlus, size: 18, color: c.accentForeground),
              ),
              title: Text(t('groups.addMembers'), style: TextStyle(color: c.primary, fontWeight: FontWeight.w600)),
              onTap: () async {
                var picked = <String>{};
                final ok = await showModalBottomSheet<bool>(
                  context: context,
                  isScrollControlled: true,
                  builder: (ctx) => StatefulBuilder(
                    builder: (ctx, set) => Padding(
                      padding: EdgeInsets.fromLTRB(16, 0, 16, MediaQuery.of(ctx).viewInsets.bottom + 16),
                      child: SingleChildScrollView(
                        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                          MemberPicker(selected: picked, exclude: conv.members.map((m) => m.userId).toSet(), onChanged: (s) => set(() => picked = s)),
                          const SizedBox(height: 12),
                          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(t('groups.add'))),
                        ]),
                      ),
                    ),
                  ),
                );
                if (ok == true && picked.isNotEmpty) {
                  await _run(() => api.post<Map<String, dynamic>>('/conversations/${conv.id}/members', body: {'userIds': picked.toList()}));
                }
              },
            ),
          for (final m in sorted)
            ListTile(
              leading: Avatar(name: members[m.userId]?.name ?? '?', url: members[m.userId]?.image, seed: m.userId, size: 40, online: presence[m.userId]?.online ?? false),
              title: Text('${members[m.userId]?.name ?? t('chat.unknownUser')}${m.userId == me ? ' (${t('chat.you')})' : ''}'),
              subtitle: m.role == 'admin'
                  ? Text(t('groups.admin'), style: TextStyle(color: c.primary, fontSize: 12.5, fontWeight: FontWeight.w500))
                  : (members[m.userId]?.handle == null ? null : Text(atHandle(members[m.userId]!.handle))),
              trailing: !isAdmin || m.userId == me
                  ? null
                  : PopupMenuButton<String>(
                      icon: const Icon(LucideIcons.ellipsisVertical, size: 18),
                      onSelected: (v) async {
                        if (v == 'role') {
                          await _run(() => api.put<Map<String, dynamic>>('/conversations/${conv.id}/members/${m.userId}/role', body: {'role': m.role == 'admin' ? 'member' : 'admin'}));
                        } else if (v == 'remove' &&
                            await confirm(context, title: t('groups.removeTitle', {'name': members[m.userId]?.name ?? ''}), action: t('groups.remove'), t: t, danger: true)) {
                          await _run(() => api.delete<dynamic>('/conversations/${conv.id}/members/${m.userId}'));
                        }
                      },
                      itemBuilder: (_) => [
                        PopupMenuItem(value: 'role', child: Text(m.role == 'admin' ? t('groups.demote') : t('groups.promote'))),
                        PopupMenuItem(value: 'remove', child: Text(t('groups.remove'), style: TextStyle(color: c.destructive))),
                      ],
                    ),
            ),
        ],
      ),
      SectionCard(children: [
        _ExportTile(conv: conv),
        ListTile(
          leading: Icon(LucideIcons.logOut, size: 20, color: c.destructive),
          title: Text(conv.type == 'channel' ? t('groups.leaveChannel') : t('groups.leave'), style: TextStyle(color: c.destructive)),
          onTap: () async {
            if (!await confirm(context, title: t('groups.leaveTitle'), action: t('groups.leave'), t: t, danger: true)) return;
            await _run(() => api.delete<dynamic>('/conversations/${conv.id}/members/$me'));
            ref.read(chatProvider.notifier).removeConversation(conv.id);
            if (context.mounted) context.go('/');
          },
        ),
        if (isAdmin)
          ListTile(
            leading: Icon(LucideIcons.trash2, size: 20, color: c.destructive),
            title: Text(t('common.delete'), style: TextStyle(color: c.destructive)),
            onTap: () async {
              if (!await confirm(context, title: t('groups.deleteTitle'), body: t('groups.deleteBody'), action: t('common.delete'), t: t, danger: true)) return;
              await _run(() => api.delete<dynamic>('/conversations/${conv.id}'));
              ref.read(chatProvider.notifier).removeConversation(conv.id);
              if (context.mounted) context.go('/');
            },
          ),
      ]),
    ]);
  }
}

class _CameraBadge extends StatelessWidget {
  const _CameraBadge();
  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    return Container(
      width: 32,
      height: 32,
      decoration: BoxDecoration(color: c.primary, shape: BoxShape.circle, border: Border.all(color: c.background, width: 2)),
      child: Icon(LucideIcons.camera, size: 15, color: c.primaryForeground),
    );
  }
}

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key, this.onSignOut});
  final Future<void> Function()? onSignOut;
  @override
  ConsumerState<ProfileScreen> createState() => _ProfileState();
}

class _ProfileState extends ConsumerState<ProfileScreen> {
  late final _name = TextEditingController(text: ref.read(sessionProvider).me!.name);
  late final _bio = TextEditingController(text: ref.read(sessionProvider).me!.active?.profile.bio ?? '');
  bool _busy = false;

  Future<void> _photo() async {
    final t = ref.read(tProvider);
    final api = ref.read(sessionProvider).api!;
    final me = ref.read(sessionProvider).me!;
    final choice = me.image == null
        ? 'change'
        : await showModalBottomSheet<String>(
            context: context,
            builder: (ctx) => SafeArea(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  ListTile(leading: const Icon(LucideIcons.image, size: 20), title: Text(t('profile.changePhoto')), onTap: () => Navigator.pop(ctx, 'change')),
                  ListTile(
                    key: const Key('remove-photo'),
                    leading: Icon(LucideIcons.trash2, size: 20, color: AppColors.of(ctx).destructive),
                    title: Text(t('profile.removePhoto'), style: TextStyle(color: AppColors.of(ctx).destructive)),
                    onTap: () => Navigator.pop(ctx, 'remove'),
                  ),
                ]),
              ),
            ),
          );
    if (choice == null) return;
    try {
      if (choice == 'remove') {
        await api.delete<dynamic>('/me/avatar');
      } else {
        final x = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 85, maxWidth: 800);
        if (x == null) return;
        final f = await api.upload(x.path, x.name, purpose: 'avatar');
        await api.put<dynamic>('/me/avatar', body: {'fileId': f['fileId']});
      }
      await ref.read(sessionProvider.notifier).reload();
    } catch (e) {
      if (mounted) showError(context, e, t);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final c = AppColors.of(context);
    final me = ref.watch(sessionProvider.select((s) => s.me))!;
    final code = ref.watch(sessionProvider.select((s) => s.translations?.code ?? 'ku'));
    final api = ref.watch(sessionProvider.select((s) => s.api))!;
    final themeMode = ref.watch(themeModeProvider);
    final session = ref.read(sessionProvider.notifier);
    return Scaffold(
      appBar: AppBar(leading: const AppBackButton(), title: Text(t('nav.profile'))),
      body: ListView(padding: const EdgeInsets.fromLTRB(16, 20, 16, 32), children: [
        Center(
          child: Semantics(
            button: true,
            label: t('profile.changePhoto'),
            child: GestureDetector(
              key: const Key('profile-photo'),
              onTap: _photo,
              child: Stack(children: [
                Avatar(name: me.name, url: me.image, seed: me.userId, size: 96),
                const PositionedDirectional(end: 0, bottom: 0, child: _CameraBadge()),
              ]),
            ),
          ),
        ),
        const SizedBox(height: 10),
        Text(me.name, textAlign: TextAlign.center, style: Theme.of(context).textTheme.titleLarge),
        Text(me.email, textAlign: TextAlign.center, style: TextStyle(color: c.mutedForeground, fontSize: 13.5)),
        if (me.active?.profile.handle != null)
          Text(atHandle(me.active!.profile.handle), textAlign: TextAlign.center, style: TextStyle(color: c.primary, fontSize: 13.5, fontWeight: FontWeight.w500)),
        // No title: the app bar already reads "Profile & settings" and the fields are labelled.
        SectionCard(
          padding: const EdgeInsets.all(14),
          children: [
            TextField(controller: _name, maxLength: 80, decoration: InputDecoration(labelText: t('profile.name'))),
            const SizedBox(height: 6),
            TextField(controller: _bio, maxLength: 280, maxLines: 3, decoration: InputDecoration(labelText: t('profile.bio'), alignLabelWithHint: true)),
            const SizedBox(height: 4),
            FilledButton(
              onPressed: _busy
                  ? null
                  : () async {
                      setState(() => _busy = true);
                      try {
                        await api.patch<dynamic>('/me/profile', body: {'name': _name.text.trim(), 'bio': _bio.text});
                        await session.reload();
                        if (context.mounted) showInfo(context, t('profile.saved'));
                      } catch (e) {
                        if (context.mounted) showError(context, e, t);
                      } finally {
                        if (mounted) setState(() => _busy = false);
                      }
                    },
              child: Text(t('common.save')),
            ),
          ],
        ),
        SectionCard(
          title: t('profile.theme'),
          padding: const EdgeInsets.all(12),
          children: [
            SegmentedButton<ThemeMode>(
              key: const Key('theme-mode'),
              showSelectedIcon: false,
              segments: [
                ButtonSegment(value: ThemeMode.system, icon: const Icon(LucideIcons.monitor, size: 16), label: Text(t('profile.themeSystem'))),
                ButtonSegment(value: ThemeMode.light, icon: const Icon(LucideIcons.sun, size: 16), label: Text(t('profile.themeLight'))),
                ButtonSegment(value: ThemeMode.dark, icon: const Icon(LucideIcons.moon, size: 16), label: Text(t('profile.themeDark'))),
              ],
              selected: {themeMode},
              onSelectionChanged: (s) => ref.read(themeModeProvider.notifier).set(s.first),
            ),
          ],
        ),
        SectionCard(
          title: t('profile.language'),
          padding: const EdgeInsets.all(12),
          children: [
            Wrap(spacing: 8, runSpacing: 8, children: [
              for (final l in supportedLocales)
                ChoiceChip(key: Key('locale-${l.code}'), label: Text(l.label), selected: code == l.code, onSelected: (_) => session.setLocale(l.code)),
            ]),
          ],
        ),
        SectionCard(children: [
          ListTile(
            leading: const Icon(LucideIcons.server, size: 20),
            title: Text(t('mobile.serverAddress')),
            subtitle: Text(api.baseUrl),
          ),
          ListTile(
            key: const Key('sign-out'),
            leading: Icon(LucideIcons.logOut, size: 20, color: c.destructive),
            title: Text(t('auth.signOut'), style: TextStyle(color: c.destructive)),
            onTap: () async {
              if (!await confirm(context, title: t('mobile.signOutConfirm'), action: t('auth.signOut'), t: t, danger: true)) return;
              await widget.onSignOut?.call();
              await session.signOut();
            },
          ),
        ]),
      ]),
    );
  }
}
