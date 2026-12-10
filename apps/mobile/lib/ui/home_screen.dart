import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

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
  void dispose() {
    _tabs.dispose();
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final c = AppColors.of(context);
    final me = ref.watch(sessionProvider.select((s) => s.me))!;
    final connected = ref.watch(chatProvider.select((s) => s.connected));
    final active = me.active!;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 12,
        shape: const Border(),
        title: _OrgSwitcher(me: me),
        actions: [
          IconButton(
            key: const Key('open-profile'),
            tooltip: t('nav.profile'),
            onPressed: () => context.push('/profile'),
            icon: Avatar(name: me.name, url: me.image, seed: me.userId, size: 34),
          ),
          const SizedBox(width: 6),
        ],
      ),
      body: Column(children: [
        if (!connected)
          Container(
            key: const Key('connection-banner'),
            width: double.infinity,
            margin: const EdgeInsets.fromLTRB(12, 0, 12, 6),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
            decoration: BoxDecoration(color: c.warningSoft, borderRadius: BorderRadius.circular(Radii.lg)),
            child: Row(children: [
              SizedBox(width: 12, height: 12, child: CircularProgressIndicator(strokeWidth: 1.6, color: c.warningText)),
              const SizedBox(width: 10),
              Text(t('connection.connecting'), style: Theme.of(context).textTheme.labelMedium?.copyWith(color: c.warningText)),
            ]),
          ),
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 2, 12, 8),
          child: TextField(
            key: const Key('search'),
            controller: _search,
            onChanged: (v) => setState(() => _query = v.trim().toLowerCase()),
            decoration: InputDecoration(
              prefixIcon: const Icon(LucideIcons.search, size: 18),
              suffixIcon: _query.isEmpty
                  ? null
                  : IconButton(
                      icon: const Icon(LucideIcons.x, size: 16),
                      onPressed: () => setState(() {
                        _search.clear();
                        _query = '';
                      }),
                    ),
              hintText: t('common.search'),
              fillColor: c.muted,
              enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(Radii.lg), borderSide: BorderSide.none),
              focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(Radii.lg), borderSide: BorderSide(color: c.ring, width: 1.5)),
            ),
          ),
        ),
        // shadcn Tabs: a muted track with the active tab raised.
        Container(
          margin: const EdgeInsets.fromLTRB(12, 0, 12, 6),
          padding: const EdgeInsets.all(3),
          height: 40,
          decoration: BoxDecoration(color: c.muted, borderRadius: BorderRadius.circular(Radii.lg)),
          child: TabBar(
            controller: _tabs,
            tabs: [
              Tab(key: const Key('tab-chats'), text: t('chat.chats')),
              Tab(key: const Key('tab-contacts'), text: t('chat.contacts')),
            ],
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
        key: const Key('new-chat'),
        tooltip: t('chat.new'),
        onPressed: () => _newMenu(context, t, active.canCreateGroups),
        child: const Icon(LucideIcons.squarePen, size: 22),
      ),
    );
  }

  void _newMenu(BuildContext context, Tr t, bool canCreate) {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            _MenuTile(icon: LucideIcons.user, label: t('chat.newChat'), onTap: () {
              Navigator.pop(ctx);
              _tabs.animateTo(1);
            }),
            if (canCreate) ...[
              _MenuTile(icon: LucideIcons.users, label: t('chat.newGroup'), onTap: () {
                Navigator.pop(ctx);
                context.push('/new/group');
              }),
              _MenuTile(icon: LucideIcons.megaphone, label: t('chat.newChannel'), onTap: () {
                Navigator.pop(ctx);
                context.push('/new/channel');
              }),
            ],
          ]),
        ),
      ),
    );
  }
}

class _MenuTile extends StatelessWidget {
  const _MenuTile({required this.icon, required this.label, required this.onTap});
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    return ListTile(
      leading: Container(
        width: 36,
        height: 36,
        decoration: BoxDecoration(color: c.accent, borderRadius: BorderRadius.circular(Radii.md)),
        child: Icon(icon, size: 18, color: c.accentForeground),
      ),
      title: Text(label),
      onTap: onTap,
    );
  }
}

/// Org name with a switcher, as the web sidebar's header.
class _OrgSwitcher extends ConsumerWidget {
  const _OrgSwitcher({required this.me});
  final Me me;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final c = AppColors.of(context);
    final active = me.active!;
    final others = me.memberships.where((m) => m.orgId != me.active?.id).toList();
    final title = Row(mainAxisSize: MainAxisSize.min, children: [
      Container(
        width: 34,
        height: 34,
        decoration: BoxDecoration(
          gradient: LinearGradient(colors: [c.primary, oklch(0.6, 0.2, 310)], begin: Alignment.topLeft, end: Alignment.bottomRight),
          borderRadius: BorderRadius.circular(Radii.md),
        ),
        alignment: Alignment.center,
        child: Text(initials(active.name), style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 13)),
      ),
      const SizedBox(width: 10),
      Flexible(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
          Text(active.name, style: Theme.of(context).textTheme.titleSmall?.copyWith(fontSize: 15.5), overflow: TextOverflow.ellipsis),
          Text(
            active.profile.handle != null ? atHandle(active.profile.handle) : me.name,
            key: const Key('my-handle'),
            style: Theme.of(context).textTheme.bodySmall,
            overflow: TextOverflow.ellipsis,
          ),
        ]),
      ),
      if (others.isNotEmpty) ...[
        const SizedBox(width: 4),
        Icon(LucideIcons.chevronsUpDown, size: 16, color: c.mutedForeground),
      ],
    ]);
    if (others.isEmpty) return title;
    return PopupMenuButton<String>(
      key: const Key('org-switcher'),
      tooltip: t('nav.switchOrg'),
      position: PopupMenuPosition.under,
      onSelected: (v) => ref.read(sessionProvider.notifier).switchOrg(v),
      itemBuilder: (_) => [
        PopupMenuItem<String>(
          enabled: false,
          height: 30,
          child: Text(t('nav.organizations'), style: TextStyle(fontSize: 12, color: c.mutedForeground)),
        ),
        for (final m in others)
          PopupMenuItem(
            value: m.orgId,
            child: Row(children: [
              Icon(LucideIcons.building2, size: 18, color: c.mutedForeground),
              const SizedBox(width: 10),
              Flexible(child: Text(m.name, overflow: TextOverflow.ellipsis)),
            ]),
          ),
      ],
      child: title,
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
      return _Empty(icon: query.isEmpty ? LucideIcons.messagesSquare : LucideIcons.searchX, text: query.isEmpty ? t('chat.noConversations') : t('common.noResults'));
    }
    return RefreshIndicator(
      onRefresh: () => ref.read(chatProvider.notifier).loadConversations(),
      child: ListView.builder(
        padding: const EdgeInsets.fromLTRB(6, 2, 6, 88),
        itemCount: list.length,
        itemBuilder: (_, i) => _ConversationTile(c: list[i]),
      ),
    );
  }
}

class _Empty extends StatelessWidget {
  const _Empty({required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Container(
            width: 52,
            height: 52,
            decoration: BoxDecoration(color: c.muted, shape: BoxShape.circle),
            child: Icon(icon, color: c.mutedForeground, size: 22),
          ),
          const SizedBox(height: 12),
          Text(text, textAlign: TextAlign.center, style: TextStyle(color: c.mutedForeground)),
        ]),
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
    final colors = AppColors.of(context);
    final locale = ref.watch(sessionProvider.select((s) => s.translations?.code ?? 'ku'));
    final me = ref.watch(sessionProvider.select((s) => s.me!.userId));
    final members = ref.watch(chatProvider.select((s) => s.members));
    final peer = c.peerId(me);
    final online = ref.watch(chatProvider.select((s) => peer != null && (s.presence[peer]?.online ?? false)));
    final typing = ref.watch(chatProvider.select((s) => s.typing[c.id]?.keys.toList() ?? const <String>[]));
    final failed = ref.watch(chatProvider.select((s) => s.outbox[c.id]?.any((o) => o.failed) ?? false));
    final title = conversationTitle(c, me, members, t);
    final last = c.lastMessage;
    final unread = c.unreadCount > 0;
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
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(Radii.lg),
        child: InkWell(
          key: Key('conversation-${c.id}'),
          borderRadius: BorderRadius.circular(Radii.lg),
          onTap: () => context.push('/chat/${c.id}'),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
            child: Row(children: [
              Avatar(name: title, url: conversationAvatar(c, me, members), seed: c.id, online: online, size: 50, icon: conversationIcon(c)),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    if (c.type != 'direct') ...[
                      Icon(c.type == 'channel' ? LucideIcons.megaphone : LucideIcons.users, size: 14, color: colors.mutedForeground),
                      const SizedBox(width: 4),
                    ],
                    Expanded(
                      child: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15.5)),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      listTime(c.lastMessageAt, locale),
                      style: TextStyle(fontSize: 12, color: unread ? colors.primary : colors.mutedForeground, fontWeight: unread ? FontWeight.w600 : FontWeight.w400),
                    ),
                  ]),
                  const SizedBox(height: 3),
                  Row(children: [
                    if (failed) ...[Icon(LucideIcons.circleAlert, size: 15, color: colors.destructive), const SizedBox(width: 4)],
                    Expanded(
                      child: Text(
                        preview,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 14,
                          color: typing.isNotEmpty ? colors.primary : (unread ? colors.foreground : colors.mutedForeground),
                          fontStyle: typing.isNotEmpty ? FontStyle.italic : FontStyle.normal,
                        ),
                      ),
                    ),
                    if (unread) ...[
                      const SizedBox(width: 8),
                      Container(
                        key: Key('unread-${c.id}'),
                        constraints: const BoxConstraints(minWidth: 20),
                        height: 20,
                        padding: const EdgeInsets.symmetric(horizontal: 6),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(color: colors.primary, borderRadius: BorderRadius.circular(999)),
                        child: Text(c.unreadCount > 99 ? '99+' : '${c.unreadCount}',
                            style: TextStyle(color: colors.primaryForeground, fontSize: 11.5, fontWeight: FontWeight.w600)),
                      ),
                    ],
                  ]),
                ]),
              ),
            ]),
          ),
        ),
      ),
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
    final c = AppColors.of(context);
    final state = ref.watch(chatProvider);
    final contacts = state.contacts
        .map((c) => (c, state.members[c.userId]?.name ?? c.name))
        .where((e) => widget.query.isEmpty || e.$2.toLowerCase().contains(widget.query) || e.$1.handle.toLowerCase().contains(widget.query))
        .toList()
      ..sort((a, b) => a.$2.compareTo(b.$2));
    return ListView(padding: const EdgeInsets.fromLTRB(6, 4, 6, 88), children: [
      Card(
        margin: const EdgeInsets.fromLTRB(6, 4, 6, 8),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(
                child: TextField(
                  key: const Key('addContact'),
                  controller: _handle,
                  decoration: InputDecoration(
                    hintText: t('contacts.addPlaceholder'),
                    prefixIcon: const Icon(LucideIcons.atSign, size: 16),
                    errorText: _error,
                  ),
                  onSubmitted: (_) => _add(),
                ),
              ),
              const SizedBox(width: 8),
              IconButton(
                style: filledIconStyle(context, size: 42),
                tooltip: t('contacts.add'),
                onPressed: _busy ? null : _add,
                icon: _busy
                    ? SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: c.primaryForeground))
                    : const Icon(LucideIcons.userPlus, size: 18),
              ),
            ]),
            const SizedBox(height: 8),
            Text(t('contacts.hint'), style: Theme.of(context).textTheme.bodySmall),
          ]),
        ),
      ),
      if (contacts.isEmpty) _Empty(icon: LucideIcons.users, text: t('contacts.empty')),
      for (final (ct, name) in contacts)
        ListTile(
          contentPadding: const EdgeInsets.symmetric(horizontal: 8),
          leading: Avatar(name: name, url: state.members[ct.userId]?.image, seed: ct.userId, online: state.presence[ct.userId]?.online ?? false),
          title: Text(name, style: const TextStyle(fontWeight: FontWeight.w600)),
          subtitle: Text(atHandle(ct.handle)),
          trailing: IconButton(
            tooltip: t('contacts.remove'),
            icon: const Icon(LucideIcons.trash2, size: 18),
            onPressed: () async {
              if (await confirm(context, title: t('contacts.removeTitle'), action: t('contacts.remove'), t: t, danger: true)) {
                await ref.read(chatProvider.notifier).removeContact(ct.userId);
              }
            },
          ),
          onTap: () async {
            try {
              final conv = await ref.read(chatProvider.notifier).openDirect(ct.userId);
              if (context.mounted) context.push('/chat/${conv.id}');
            } catch (e) {
              if (context.mounted) showError(context, e, t);
            }
          },
        ),
    ]);
  }
}
