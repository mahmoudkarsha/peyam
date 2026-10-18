import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/models.dart';
import '../state/chat.dart';
import '../state/session.dart';
import 'common.dart';
import 'theme.dart';

class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});
  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> with SingleTickerProviderStateMixin {
  late final _tabs = TabController(length: 2, vsync: this);
  final _search = TextEditingController();
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final me = ref.watch(sessionProvider.select((s) => s.me))!;
    final connected = ref.watch(chatProvider.select((s) => s.connected));
    final active = me.active!;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 12,
        title: Row(children: [
          GestureDetector(
            onTap: () => context.push('/profile'),
            child: Avatar(name: me.name, url: me.image, seed: me.userId, size: 38),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(active.name, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16), overflow: TextOverflow.ellipsis),
              Text(
                active.profile.handle != null ? '${me.name} · @${active.profile.handle}' : me.name,
                style: Theme.of(context).textTheme.bodySmall,
                overflow: TextOverflow.ellipsis,
              ),
            ]),
          ),
        ]),
        actions: [_OrgMenu(me: me)],
        bottom: TabBar(controller: _tabs, tabs: [Tab(text: t('chat.chats')), Tab(text: t('chat.contacts'))]),
      ),
      body: Column(children: [
        if (!connected)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            color: AppColors.of(context).warningSoft,
            child: Text(t('connection.connecting'),
                style: Theme.of(context).textTheme.labelMedium?.copyWith(color: AppColors.of(context).warningText)),
          ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
          child: TextField(
            controller: _search,
            onChanged: (v) => setState(() => _query = v.trim().toLowerCase()),
            decoration: InputDecoration(
              prefixIcon: const Icon(Icons.search),
              hintText: t('common.search'),
              fillColor: Theme.of(context).colorScheme.surfaceContainerLow,
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(8),
                borderSide: BorderSide(color: Theme.of(context).colorScheme.outlineVariant),
              ),
            ),
          ),
        ),
        Expanded(
          child: TabBarView(controller: _tabs, children: [
            _ConversationList(query: _query),
            _ContactsTab(query: _query),
          ]),
        ),
      ]),
      floatingActionButton: FloatingActionButton(
        onPressed: () => _newMenu(context, t, active.canCreateGroups),
        child: const Icon(Icons.edit_outlined),
      ),
    );
  }

  void _newMenu(BuildContext context, Tr t, bool canCreate) {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          ListTile(
            leading: const Icon(Icons.person_outline),
            title: Text(t('chat.newChat')),
            onTap: () {
              Navigator.pop(ctx);
              _tabs.animateTo(1);
            },
          ),
          if (canCreate) ...[
            ListTile(
              leading: const Icon(Icons.groups_outlined),
              title: Text(t('chat.newGroup')),
              onTap: () {
                Navigator.pop(ctx);
                context.push('/new/group');
              },
            ),
            ListTile(
              leading: const Icon(Icons.campaign_outlined),
              title: Text(t('chat.newChannel')),
              onTap: () {
                Navigator.pop(ctx);
                context.push('/new/channel');
              },
            ),
          ],
        ]),
      ),
    );
  }
}

class _OrgMenu extends ConsumerWidget {
  const _OrgMenu({required this.me});
  final Me me;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final others = me.memberships.where((m) => m.orgId != me.active?.id).toList();
    return PopupMenuButton<String>(
      onSelected: (v) async {
        if (v == 'profile') {
          context.push('/profile');
        } else if (v.startsWith('org:')) {
          await ref.read(sessionProvider.notifier).switchOrg(v.substring(4));
        }
      },
      itemBuilder: (_) => [
        PopupMenuItem(value: 'profile', child: ListTile(leading: const Icon(Icons.settings_outlined), title: Text(t('nav.profile')))),
        if (others.isNotEmpty) const PopupMenuDivider(),
        for (final m in others)
          PopupMenuItem(value: 'org:${m.orgId}', child: ListTile(leading: const Icon(Icons.apartment_outlined), title: Text(m.name))),
      ],
    );
  }
}

class _ConversationList extends ConsumerWidget {
  const _ConversationList({required this.query});
  final String query;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final me = ref.watch(sessionProvider.select((s) => s.me!.userId));
    final state = ref.watch(chatProvider);
    final list = state.sorted.where((c) => query.isEmpty || conversationTitle(c, me, state.members, t).toLowerCase().contains(query)).toList();
    if (list.isEmpty) {
      return Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(query.isEmpty ? t('chat.noConversations') : t('common.noResults'), textAlign: TextAlign.center)));
    }
    return RefreshIndicator(
      onRefresh: () => ref.read(chatProvider.notifier).loadConversations(),
      child: ListView.builder(
        itemCount: list.length,
        itemBuilder: (_, i) => _ConversationTile(c: list[i]),
      ),
    );
  }
}

class _ConversationTile extends ConsumerWidget {
  const _ConversationTile({required this.c});
  final Conversation c;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final locale = ref.watch(sessionProvider.select((s) => s.translations?.code ?? 'ku'));
    final me = ref.watch(sessionProvider.select((s) => s.me!.userId));
    final members = ref.watch(chatProvider.select((s) => s.members));
    final peer = c.peerId(me);
    final online = ref.watch(chatProvider.select((s) => peer != null && (s.presence[peer]?.online ?? false)));
    final typing = ref.watch(chatProvider.select((s) => s.typing[c.id]?.keys.toList() ?? const <String>[]));
    final failed = ref.watch(chatProvider.select((s) => s.outbox[c.id]?.any((o) => o.failed) ?? false));
    final title = conversationTitle(c, me, members, t);
    final last = c.lastMessage;
    String preview;
    if (typing.isNotEmpty) {
      preview = c.isDirect ? t('chat.typing') : t('chat.userTyping', {'name': members[typing.first]?.name ?? ''});
    } else if (last == null) {
      preview = t('chat.noMessages');
    } else {
      final prefix = last.deleted || last.type == 'call'
          ? ''
          : last.senderId == me
              ? '${t('chat.you')}: '
              : (!c.isDirect ? '${(members[last.senderId]?.name ?? '').split(' ').first}: ' : '');
      preview = prefix + messagePreview(last, t, me: me);
    }
    return ListTile(
      onTap: () => context.push('/chat/${c.id}'),
      leading: Avatar(name: title, url: conversationAvatar(c, me, members), seed: c.id, online: online, size: 50, icon: conversationIcon(c)),
      title: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600)),
      subtitle: Row(children: [
        if (failed) Icon(Icons.error_outline, size: 15, color: Theme.of(context).colorScheme.error),
        Expanded(
          child: Text(preview,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: typing.isNotEmpty ? TextStyle(color: Theme.of(context).colorScheme.primary, fontStyle: FontStyle.italic) : null),
        ),
      ]),
      trailing: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.end, children: [
        Text(listTime(c.lastMessageAt, locale), style: Theme.of(context).textTheme.bodySmall),
        const SizedBox(height: 4),
        if (c.unreadCount > 0)
          Badge(label: Text(c.unreadCount > 99 ? '99+' : '${c.unreadCount}'), backgroundColor: Theme.of(context).colorScheme.primary),
      ]),
    );
  }
}

class _ContactsTab extends ConsumerStatefulWidget {
  const _ContactsTab({required this.query});
  final String query;
  @override
  ConsumerState<_ContactsTab> createState() => _ContactsTabState();
}

class _ContactsTabState extends ConsumerState<_ContactsTab> {
  final _handle = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _add() async {
    final t = ref.read(tProvider);
    if (_handle.text.trim().isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final chat = ref.read(chatProvider.notifier);
      final p = await chat.verifyHandle(_handle.text);
      await chat.addContact(p);
      _handle.clear();
      if (mounted) showInfo(context, t('contacts.added', {'name': p.name}));
    } catch (e) {
      setState(() => _error = errorText(e, t));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final state = ref.watch(chatProvider);
    final contacts = state.contacts
        .map((c) => (c, state.members[c.userId]?.name ?? c.name))
        .where((e) => widget.query.isEmpty || e.$2.toLowerCase().contains(widget.query) || e.$1.handle.toLowerCase().contains(widget.query))
        .toList()
      ..sort((a, b) => a.$2.compareTo(b.$2));
    return ListView(children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
        child: Row(children: [
          Expanded(
            child: TextField(
              key: const Key('addContact'),
              controller: _handle,
              decoration: InputDecoration(hintText: t('contacts.addPlaceholder'), isDense: true, errorText: _error),
              onSubmitted: (_) => _add(),
            ),
          ),
          const SizedBox(width: 8),
          IconButton.filled(onPressed: _busy ? null : _add, icon: const Icon(Icons.person_add_alt_1)),
        ]),
      ),
      Padding(padding: const EdgeInsets.fromLTRB(16, 6, 16, 6), child: Text(t('contacts.hint'), style: Theme.of(context).textTheme.bodySmall)),
      if (contacts.isEmpty) Padding(padding: const EdgeInsets.all(24), child: Center(child: Text(t('contacts.empty')))),
      for (final (c, name) in contacts)
        ListTile(
          leading: Avatar(name: name, url: state.members[c.userId]?.image, seed: c.userId, online: state.presence[c.userId]?.online ?? false),
          title: Text(name),
          subtitle: Text('@${c.handle}'),
          trailing: IconButton(
            icon: const Icon(Icons.delete_outline),
            onPressed: () async {
              if (await confirm(context, title: t('contacts.removeTitle'), action: t('contacts.remove'), t: t, danger: true)) {
                await ref.read(chatProvider.notifier).removeContact(c.userId);
              }
            },
          ),
          onTap: () async {
            try {
              final conv = await ref.read(chatProvider.notifier).openDirect(c.userId);
              if (context.mounted) context.push('/chat/${conv.id}');
            } catch (e) {
              if (context.mounted) showError(context, e, t);
            }
          },
        ),
    ]);
  }
}
