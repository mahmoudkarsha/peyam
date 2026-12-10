import {
  AlertCircleIcon,
  Building2Icon,
  CheckIcon,
  ChevronsUpDownIcon,
  LogOutIcon,
  MegaphoneIcon,
  SearchIcon,
  SettingsIcon,
  ShieldIcon,
  SquarePenIcon,
  UserRoundPlusIcon,
  UsersIcon,
  WifiOffIcon,
} from 'lucide-react';
import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import { Link, useNavigate } from 'react-router';
import { cn } from 'cn';
import type { ConversationDto } from '@messenger/shared';
import { UserAvatar } from '@/components/app/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ThemeSubmenu } from '@/components/app/theme-menu';
import { useChat } from '@/stores/chat';
import { useSession } from '@/stores/session';
import { ContactsPanel } from './ContactsPanel';
import { conversationAvatar, conversationTitle, listTime, messagePreview, peerId } from './helpers';
import { NewGroupModal } from './NewGroupModal';
import { ProfileModal } from './ProfileModal';

export function Sidebar({ activeId, className }: { activeId: string | null; className?: string }) {
  const { t } = useTranslation();
  const connection = useChat((s) => s.connection);
  const unread = useChat((s) => Object.values(s.conversations).reduce((n, c) => n + (c.unreadCount > 0 ? 1 : 0), 0));
  const [tab, setTab] = useState<'chats' | 'contacts'>('chats');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<null | 'group' | 'channel' | 'profile'>(null);

  return (
    <aside data-testid="sidebar" className={cn('flex h-full flex-col bg-sidebar text-sidebar-foreground', className)}>
      <header className="flex items-center gap-1 px-3 pt-3 pb-2">
        <OrgSwitcher />
        <NewMenu onContacts={() => setTab('contacts')} onCreate={setModal} />
      </header>

      {connection !== 'online' && (
        <div
          role="status"
          data-testid="connection-banner"
          className="mx-3 mb-2 flex items-center gap-2 rounded-lg bg-warning/15 px-3 py-1.5 text-xs font-medium text-foreground"
        >
          <WifiOffIcon className="size-3.5 text-warning" />
          {connection === 'connecting' ? t('connection.connecting') : t('connection.offline')}
        </div>
      )}

      <div className="space-y-2 px-3 pb-2">
        <InputGroup className="h-9 rounded-xl bg-background">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            placeholder={t('common.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t('common.search')}
            data-testid="sidebar-search"
          />
        </InputGroup>
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList className="w-full">
            <TabsTrigger value="chats" data-testid="tab-chats">
              {t('chat.chats')}
              {unread > 0 && (
                <Badge className="h-4 min-w-4 rounded-full px-1 text-[10px] tabular-nums">{unread}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="contacts" data-testid="tab-contacts">
              {t('chat.contacts')}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2 scrollbar-thin" data-testid="sidebar-body">
        {tab === 'chats' ? <ConversationList activeId={activeId} query={query} /> : <ContactsPanel query={query} />}
      </div>

      <footer className="border-t p-2">
        <UserMenu onProfile={() => setModal('profile')} />
      </footer>

      {(modal === 'group' || modal === 'channel') && <NewGroupModal type={modal} onClose={() => setModal(null)} />}
      {modal === 'profile' && <ProfileModal onClose={() => setModal(null)} />}
    </aside>
  );
}

function OrgMark({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground',
        className,
      )}
      aria-hidden
    >
      {(name.trim()[0] ?? '?').toUpperCase()}
    </span>
  );
}

function OrgSwitcher() {
  const { t } = useTranslation();
  const me = useSession((s) => s.me)!;
  const switchOrg = useSession((s) => s.switchOrg);
  const navigate = useNavigate();
  const orgName = me.active?.org?.name ?? '';
  const others = me.memberships.filter((m) => m.orgId !== me.active?.org?.id);
  const isAdmin = me.active?.permissions.isOrgAdmin;
  const isPlatform = me.user.isPlatformAdmin;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1 text-start transition-colors hover:bg-sidebar-accent aria-expanded:bg-sidebar-accent"
          aria-label={t('nav.switchOrg')}
          data-testid="org-switcher"
        >
          <OrgMark name={orgName} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{orgName}</span>
            <span className="block truncate text-xs text-muted-foreground" data-testid="my-handle">
              {me.active?.profile.handle ? <bdi>@{me.active.profile.handle}</bdi> : me.user.name}
            </span>
          </span>
          <ChevronsUpDownIcon className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="text-xs text-muted-foreground">{t('nav.organizations')}</DropdownMenuLabel>
        <DropdownMenuItem disabled className="opacity-100">
          <OrgMark name={orgName} className="size-6 rounded-md text-xs" />
          <span className="flex-1 truncate">{orgName}</span>
          <CheckIcon className="text-primary" />
        </DropdownMenuItem>
        {others.map((m) => (
          <DropdownMenuItem
            key={m.orgId}
            onSelect={async () => {
              await switchOrg(m.orgId);
              navigate('/');
            }}
          >
            <OrgMark name={m.name} className="size-6 rounded-md bg-muted text-xs text-foreground" />
            <span className="truncate">{m.name}</span>
          </DropdownMenuItem>
        ))}
        {(isAdmin || isPlatform) && <DropdownMenuSeparator />}
        {isAdmin && (
          <DropdownMenuItem asChild>
            <Link to="/admin" data-testid="nav-admin">
              <ShieldIcon /> {t('nav.admin')}
            </Link>
          </DropdownMenuItem>
        )}
        {isPlatform && (
          <DropdownMenuItem asChild>
            <Link to="/platform" data-testid="nav-platform">
              <Building2Icon /> {t('nav.platform')}
            </Link>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NewMenu({
  onContacts,
  onCreate,
}: {
  onContacts: () => void;
  onCreate: (kind: 'group' | 'channel') => void;
}) {
  const { t } = useTranslation();
  const canCreate = useSession((s) => s.me?.active?.permissions.canCreateGroups);
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-lg" className="rounded-xl" aria-label={t('chat.new')} data-testid="new-menu">
              <SquarePenIcon className="size-[18px]" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{t('chat.new')}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onSelect={onContacts}>
          <UserRoundPlusIcon /> {t('chat.newChat')}
        </DropdownMenuItem>
        {canCreate && (
          <>
            <DropdownMenuItem onSelect={() => onCreate('group')} data-testid="new-group">
              <UsersIcon /> {t('chat.newGroup')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onCreate('channel')} data-testid="new-channel">
              <MegaphoneIcon /> {t('chat.newChannel')}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserMenu({ onProfile }: { onProfile: () => void }) {
  const { t } = useTranslation();
  const me = useSession((s) => s.me)!;
  const signOut = useSession((s) => s.signOut);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex w-full items-center gap-2.5 rounded-xl p-1.5 text-start transition-colors hover:bg-sidebar-accent aria-expanded:bg-sidebar-accent"
          aria-label={t('nav.menu')}
          data-testid="user-menu"
        >
          <UserAvatar name={me.user.name} src={me.user.image} seed={me.user.id} size={36} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{me.user.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{me.user.email}</span>
          </span>
          <SettingsIcon className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-(--radix-dropdown-menu-trigger-width) min-w-56">
        <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">{me.user.email}</DropdownMenuLabel>
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={onProfile} data-testid="open-profile">
            <SettingsIcon /> {t('nav.profile')}
          </DropdownMenuItem>
          <ThemeSubmenu />
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => void signOut()} data-testid="sign-out">
          <LogOutIcon /> {t('auth.signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ConversationList({ activeId, query }: { activeId: string | null; query: string }) {
  const { t } = useTranslation();
  const conversations = useChat((s) => s.conversations);
  const members = useChat((s) => s.members);
  const userId = useChat((s) => s.userId);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(conversations)
      .filter((c) => !q || conversationTitle(c, userId, members, t).toLowerCase().includes(q))
      .sort((a, b) => (b.lastMessageAt ?? b.createdAt).localeCompare(a.lastMessageAt ?? a.createdAt));
  }, [conversations, members, userId, query, t]);

  if (list.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-sm text-muted-foreground">
        {query ? t('common.noResults') : t('chat.noConversations')}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-0.5" role="list">
      {list.map((c) => (
        <ConversationItem key={c.id} c={c} active={c.id === activeId} />
      ))}
    </div>
  );
}

const ConversationItem = memo(function ConversationItem({ c, active }: { c: ConversationDto; active: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const userId = useChat((s) => s.userId);
  const members = useChat((s) => s.members);
  const peer = peerId(c, userId);
  const online = useChat((s) => (peer ? Boolean(s.presence[peer]?.online) : false));
  const typingUsers = useChat(useShallow((s) => Object.keys(s.typing[c.id] ?? {})));
  const outbox = useChat((s) => s.outbox[c.id]);
  const failed = outbox?.some((o) => o.status === 'failed');

  const title = conversationTitle(c, userId, members, t);
  const typing =
    typingUsers.length > 0
      ? c.type === 'direct'
        ? t('chat.typing')
        : t('chat.userTyping', { name: members[typingUsers[0]!]?.name ?? '' })
      : null;
  const last = c.lastMessage;
  const senderPrefix =
    last && (last.type === 'call' || last.type === 'system')
      ? ''
      : last && c.type !== 'direct' && !last.deletedAt
        ? `${last.senderId === userId ? t('chat.you') : (members[last.senderId]?.name ?? '').split(' ')[0]}: `
        : last && last.senderId === userId && !last.deletedAt
          ? `${t('chat.you')}: `
          : '';
  const unread = c.unreadCount > 0 && !active;

  return (
    <button
      role="listitem"
      data-testid="conversation-item"
      data-active={active || undefined}
      onClick={() => navigate(`/c/${c.id}`)}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-start transition-colors outline-none hover:bg-sidebar-accent/70 focus-visible:ring-2 focus-visible:ring-sidebar-ring',
        active && 'bg-sidebar-accent hover:bg-sidebar-accent',
      )}
    >
      <UserAvatar
        name={title}
        src={conversationAvatar(c, userId, members)}
        seed={c.id}
        online={online}
        size={48}
        icon={c.type === 'channel' ? <MegaphoneIcon /> : c.type === 'group' ? <UsersIcon /> : undefined}
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</span>
          <span className={cn('shrink-0 text-[11px] tabular-nums', unread ? 'font-semibold text-primary' : 'text-muted-foreground')}>
            {listTime(c.lastMessageAt)}
          </span>
        </span>
        <span className="mt-0.5 flex items-center gap-2">
          {typing ? (
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-primary">{typing}</span>
          ) : (
            <span className={cn('min-w-0 flex-1 truncate text-[13px]', unread ? 'text-foreground' : 'text-muted-foreground')}>
              {failed && <AlertCircleIcon className="me-1 inline size-3.5 -translate-y-px text-destructive" />}
              {last ? senderPrefix + messagePreview(last, t, userId) : t('chat.noMessages')}
            </span>
          )}
          {unread && (
            <Badge className="h-5 min-w-5 shrink-0 rounded-full px-1.5 text-[11px] tabular-nums" data-testid="unread-badge">
              {c.unreadCount > 99 ? '99+' : c.unreadCount}
            </Badge>
          )}
        </span>
      </span>
    </button>
  );
});
