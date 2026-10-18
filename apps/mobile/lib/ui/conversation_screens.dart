import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../core/i18n.dart';
import '../core/models.dart';
import '../state/chat.dart';
import '../state/session.dart';
import 'common.dart';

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
      Row(children: [
        Expanded(child: TextField(controller: _handle, decoration: InputDecoration(hintText: t('contacts.addPlaceholder'), isDense: true, errorText: _error), onSubmitted: (_) => _add())),
        IconButton(icon: const Icon(Icons.person_add_alt_1), onPressed: _add),
      ]),
      const SizedBox(height: 8),
      if (people.isEmpty) Padding(padding: const EdgeInsets.all(12), child: Text(t('contacts.empty'))),
      for (final (id, name) in people)
        CheckboxListTile(
          value: widget.selected.contains(id),
          onChanged: (v) => widget.onChanged(v == true ? {...widget.selected, id} : ({...widget.selected}..remove(id))),
          secondary: Avatar(name: name, url: state.members[id]?.image, seed: id, size: 36),
          title: Text(name),
          subtitle: state.members[id]?.handle == null ? null : Text('@${state.members[id]!.handle}'),
        ),
      Text(t('groups.selected', {'count': widget.selected.length}), style: Theme.of(context).textTheme.bodySmall),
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
      appBar: AppBar(title: Text(widget.type == 'channel' ? t('chat.newChannel') : t('chat.newGroup'))),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        TextField(controller: _name, maxLength: 80, decoration: InputDecoration(labelText: t('groups.name'), helperText: widget.type == 'channel' ? t('groups.channelHint') : null), onChanged: (_) => setState(() {})),
        const SizedBox(height: 12),
        Text(t('groups.members'), style: Theme.of(context).textTheme.titleSmall),
        MemberPicker(selected: _members, onChanged: (s) => setState(() => _members = s)),
      ]),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: FilledButton(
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
    if (conv == null) return Scaffold(appBar: AppBar());
    return Scaffold(
      appBar: AppBar(title: Text(conv.isDirect ? t('chat.contactInfo') : conv.type == 'channel' ? t('groups.channelInfo') : t('groups.groupInfo'))),
      body: conv.isDirect ? _DirectInfo(conv: conv) : _GroupInfo(conv: conv),
    );
  }
}

class _DirectInfo extends ConsumerWidget {
  const _DirectInfo({required this.conv});
  final Conversation conv;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final me = ref.watch(sessionProvider.select((s) => s.me!.userId));
    final peer = conv.peerId(me)!;
    final p = ref.watch(chatProvider.select((s) => s.members[peer]));
    final presence = ref.watch(chatProvider.select((s) => s.presence[peer]));
    final isContact = ref.watch(chatProvider.select((s) => s.contacts.any((c) => c.userId == peer)));
    return ListView(padding: const EdgeInsets.all(24), children: [
      Center(child: Avatar(name: p?.name ?? '?', url: p?.image, seed: peer, size: 104, online: presence?.online ?? false)),
      const SizedBox(height: 12),
      Text(p?.name ?? '', textAlign: TextAlign.center, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w600)),
      if (p?.handle != null) Text('@${p!.handle}', textAlign: TextAlign.center),
      Text(lastSeenLabel(presence, t), textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodySmall),
      if (p?.bio != null) Padding(padding: const EdgeInsets.only(top: 16), child: Text(p!.bio!, textAlign: TextAlign.center)),
      const SizedBox(height: 24),
      OutlinedButton.icon(
        icon: const Icon(Icons.notifications_active_outlined),
        label: Text(t('chat.poke')),
        onPressed: () async {
          try {
            await ref.read(chatProvider.notifier).poke(conv.id);
            if (context.mounted) showInfo(context, t('chat.pokeSent'));
          } catch (e) {
            if (context.mounted) showError(context, e, t);
          }
        },
      ),
      if (!isContact && p != null)
        OutlinedButton.icon(
          icon: const Icon(Icons.person_add_alt_1),
          label: Text(t('contacts.add')),
          onPressed: () async {
            await ref.read(chatProvider.notifier).addContact(p);
            if (context.mounted) showInfo(context, t('contacts.added', {'name': p.name}));
          },
        ),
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
    final api = ref.watch(sessionProvider.select((s) => s.api))!;
    final me = ref.watch(sessionProvider.select((s) => s.me!.userId));
    final members = ref.watch(chatProvider.select((s) => s.members));
    final presence = ref.watch(chatProvider.select((s) => s.presence));
    final conv = ref.watch(chatProvider.select((s) => s.conversations[widget.conv.id])) ?? widget.conv;
    final isAdmin = conv.myRole == 'admin';
    final sorted = [...conv.members]..sort((a, b) => a.role == b.role ? (members[a.userId]?.name ?? '').compareTo(members[b.userId]?.name ?? '') : (a.role == 'admin' ? -1 : 1));

    return ListView(padding: const EdgeInsets.all(16), children: [
      Row(children: [
        GestureDetector(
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
          child: Avatar(name: conv.name ?? '', url: conv.avatarFileId == null ? null : '/api/files/${conv.avatarFileId}', seed: conv.id, size: 64, icon: conversationIcon(conv)),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: isAdmin
              ? TextField(
                  controller: _name,
                  decoration: InputDecoration(
                    labelText: t('groups.name'),
                    suffixIcon: IconButton(
                      icon: const Icon(Icons.check),
                      onPressed: () => _run(() => api.patch<Map<String, dynamic>>('/conversations/${conv.id}', body: {'name': _name.text.trim()})),
                    ),
                  ),
                )
              : Text(conv.name ?? '', style: Theme.of(context).textTheme.titleLarge),
        ),
      ]),
      const SizedBox(height: 8),
      Text(t(conv.type == 'channel' ? 'chat.subscribers' : 'chat.members', {'count': conv.memberCount}), style: Theme.of(context).textTheme.bodySmall),
      const Divider(height: 28),
      Row(children: [
        Expanded(child: Text(t('groups.members'), style: Theme.of(context).textTheme.titleSmall)),
        if (isAdmin)
          TextButton.icon(
            icon: const Icon(Icons.person_add_alt_1),
            label: Text(t('groups.addMembers')),
            onPressed: () async {
              var picked = <String>{};
              final ok = await showModalBottomSheet<bool>(
                context: context,
                isScrollControlled: true,
                builder: (ctx) => StatefulBuilder(
                  builder: (ctx, set) => Padding(
                    padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(ctx).viewInsets.bottom + 16),
                    child: SingleChildScrollView(
                      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                        MemberPicker(selected: picked, exclude: conv.members.map((m) => m.userId).toSet(), onChanged: (s) => set(() => picked = s)),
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
      ]),
      for (final m in sorted)
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: Avatar(name: members[m.userId]?.name ?? '?', url: members[m.userId]?.image, seed: m.userId, size: 40, online: presence[m.userId]?.online ?? false),
          title: Text('${members[m.userId]?.name ?? t('chat.unknownUser')}${m.userId == me ? ' (${t('chat.you')})' : ''}'),
          subtitle: m.role == 'admin' ? Text(t('groups.admin')) : null,
          trailing: !isAdmin || m.userId == me
              ? null
              : PopupMenuButton<String>(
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
                    PopupMenuItem(value: 'remove', child: Text(t('groups.remove'))),
                  ],
                ),
        ),
      const Divider(height: 28),
      OutlinedButton.icon(
        icon: const Icon(Icons.logout),
        label: Text(conv.type == 'channel' ? t('groups.leaveChannel') : t('groups.leave')),
        onPressed: () async {
          if (!await confirm(context, title: t('groups.leaveTitle'), action: t('groups.leave'), t: t, danger: true)) return;
          await _run(() => api.delete<dynamic>('/conversations/${conv.id}/members/$me'));
          ref.read(chatProvider.notifier).removeConversation(conv.id);
          if (context.mounted) context.go('/');
        },
      ),
      if (isAdmin)
        TextButton.icon(
          style: TextButton.styleFrom(foregroundColor: Theme.of(context).colorScheme.error),
          icon: const Icon(Icons.delete_outline),
          label: Text(t('common.delete')),
          onPressed: () async {
            if (!await confirm(context, title: t('groups.deleteTitle'), body: t('groups.deleteBody'), action: t('common.delete'), t: t, danger: true)) return;
            await _run(() => api.delete<dynamic>('/conversations/${conv.id}'));
            ref.read(chatProvider.notifier).removeConversation(conv.id);
            if (context.mounted) context.go('/');
          },
        ),
    ]);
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

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final me = ref.watch(sessionProvider.select((s) => s.me))!;
    final code = ref.watch(sessionProvider.select((s) => s.translations?.code ?? 'ku'));
    final api = ref.watch(sessionProvider.select((s) => s.api))!;
    final session = ref.read(sessionProvider.notifier);
    return Scaffold(
      appBar: AppBar(title: Text(t('nav.profile'))),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Center(
          child: GestureDetector(
            onTap: () async {
              final x = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 85, maxWidth: 800);
              if (x == null) return;
              try {
                final f = await api.upload(x.path, x.name, purpose: 'avatar');
                await api.put<dynamic>('/me/avatar', body: {'fileId': f['fileId']});
                await session.reload();
              } catch (e) {
                if (context.mounted) showError(context, e, t);
              }
            },
            child: Stack(children: [
              Avatar(name: me.name, url: me.image, seed: me.userId, size: 96),
              const PositionedDirectional(end: 0, bottom: 0, child: CircleAvatar(radius: 16, child: Icon(Icons.camera_alt, size: 16))),
            ]),
          ),
        ),
        const SizedBox(height: 8),
        Text(me.email, textAlign: TextAlign.center),
        if (me.active?.profile.handle != null) Text('@${me.active!.profile.handle}', textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodySmall),
        const SizedBox(height: 16),
        TextField(controller: _name, maxLength: 80, decoration: InputDecoration(labelText: t('profile.name'))),
        TextField(controller: _bio, maxLength: 280, maxLines: 3, decoration: InputDecoration(labelText: t('profile.bio'))),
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
        const Divider(height: 32),
        Text(t('profile.language'), style: Theme.of(context).textTheme.titleSmall),
        Wrap(spacing: 6, children: [
          for (final l in supportedLocales) ChoiceChip(label: Text(l.label), selected: code == l.code, onSelected: (_) => session.setLocale(l.code)),
        ]),
        const Divider(height: 32),
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: const Icon(Icons.dns_outlined),
          title: Text(t('mobile.serverAddress')),
          subtitle: Text(api.baseUrl),
        ),
        OutlinedButton.icon(
          style: OutlinedButton.styleFrom(foregroundColor: Theme.of(context).colorScheme.error),
          icon: const Icon(Icons.logout),
          label: Text(t('auth.signOut')),
          onPressed: () async {
            if (!await confirm(context, title: t('mobile.signOutConfirm'), action: t('auth.signOut'), t: t, danger: true)) return;
            await widget.onSignOut?.call();
            await session.signOut();
          },
        ),
      ]),
    );
  }
}
