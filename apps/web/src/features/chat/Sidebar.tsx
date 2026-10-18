import { memo, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import { Link, useNavigate } from 'react-router';
import type { ConversationDto } from '@messenger/shared';
import { Icon } from '@/components/Icon';
import { Avatar } from '@/components/ui';
import { useClickOutside } from '@/lib/hooks';
import { useChat } from '@/stores/chat';
import { useSession } from '@/stores/session';
import { ContactsPanel } from './ContactsPanel';
import { conversationAvatar, conversationTitle, listTime, messagePreview, peerId } from './helpers';
import { NewGroupModal } from './NewGroupModal';
import { ProfileModal } from './ProfileModal';

export function Sidebar({ activeId }: { activeId: string | null }) {
  const { t } = useTranslation();
  const me = useSession((s) => s.me)!;
  const connection = useChat((s) => s.connection);
  const [tab, setTab] = useState<'chats' | 'contacts'>('chats');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<null | 'group' | 'channel' | 'profile'>(null);
  const [fabOpen, setFabOpen] = useState(false);
  const fabRef = useRef<HTMLDivElement>(null);
  useClickOutside(fabRef, () => setFabOpen(false));
  const canCreate = me.active?.permissions.canCreateGroups;

  return (
    <aside className="sidebar">
      <SidebarHeader onProfile={() => setModal('profile')} />
      {connection !== 'online' && (
        <div className="conn-banner">
          <Icon name="refresh" size={14} /> {connection === 'connecting' ? t('connection.connecting') : t('connection.offline')}
        </div>
      )}
      <div className="tabs" role="tablist">
        <button className={`tab${tab === 'chats' ? ' active' : ''}`} onClick={() => setTab('chats')} role="tab">
          {t('chat.chats')}
        </button>
        <button className={`tab${tab === 'contacts' ? ' active' : ''}`} onClick={() => setTab('contacts')} role="tab">
          {t('chat.contacts')}
        </button>
      </div>
      <div className="search">
        <Icon name="search" size={18} />
        <input className="input" placeholder={t('common.search')} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="sidebar-body">
        {tab === 'chats' ? <ConversationList activeId={activeId} query={query} /> : <ContactsPanel query={query} />}
        <div ref={fabRef}>
          {fabOpen && (
            <div className="menu end up" style={{ position: 'absolute', insetInlineEnd: 18, bottom: 80, top: 'auto' }}>
              <button onClick={() => { setTab('contacts'); setFabOpen(false); }}>
                <Icon name="user" /> {t('chat.newChat')}
              </button>
              {canCreate && (
                <>
                  <button onClick={() => { setModal('group'); setFabOpen(false); }}>
                    <Icon name="users" /> {t('chat.newGroup')}
                  </button>
                  <button onClick={() => { setModal('channel'); setFabOpen(false); }}>
                    <Icon name="megaphone" /> {t('chat.newChannel')}
                  </button>
                </>
              )}
            </div>
          )}
          <button className="fab" onClick={() => setFabOpen((v) => !v)} aria-label={t('chat.new')}>
            <Icon name={fabOpen ? 'x' : 'plus'} size={24} />
          </button>
        </div>
      </div>
      {(modal === 'group' || modal === 'channel') && <NewGroupModal type={modal} onClose={() => setModal(null)} />}
      {modal === 'profile' && <ProfileModal onClose={() => setModal(null)} />}
    </aside>
  );
}

function SidebarHeader({ onProfile }: { onProfile: () => void }) {
  const { t } = useTranslation();
  const me = useSession((s) => s.me)!;
  const switchOrg = useSession((s) => s.switchOrg);
  const signOut = useSession((s) => s.signOut);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));
  const others = me.memberships.filter((m) => m.orgId !== me.active?.org?.id);

  return (
    <div className="sidebar-header">
      <div className="menu-anchor" ref={ref}>
        <button className="icon-btn" style={{ width: 44, height: 44 }} onClick={() => setOpen((v) => !v)} aria-label={t('nav.menu')}>
          <Avatar name={me.user.name} src={me.user.image} size={40} seed={me.user.id} />
        </button>
        {open && (
          <div className="menu">
            <div className="label">{me.user.email}</div>
            <button onClick={() => { setOpen(false); onProfile(); }}>
              <Icon name="user" /> {t('nav.profile')}
            </button>
            {me.active?.permissions.isOrgAdmin && (
              <Link to="/admin" onClick={() => setOpen(false)}>
                <Icon name="shield" /> {t('nav.admin')}
              </Link>
            )}
            {me.user.isPlatformAdmin && (
              <Link to="/platform" onClick={() => setOpen(false)}>
                <Icon name="building" /> {t('nav.platform')}
              </Link>
            )}
            {others.length > 0 && (
              <>
                <hr />
                <div className="label">{t('nav.switchOrg')}</div>
                {others.map((m) => (
                  <button
                    key={m.orgId}
                    onClick={async () => {
                      setOpen(false);
                      await switchOrg(m.orgId);
                      navigate('/');
                    }}
                  >
                    <Icon name="building" /> {m.name}
                  </button>
                ))}
              </>
            )}
            <hr />
            <button className="danger" onClick={() => void signOut()}>
              <Icon name="logout" /> {t('auth.signOut')}
            </button>
          </div>
        )}
      </div>
      <div className="org">
        <div className="org-name truncate">{me.active?.org?.name}</div>
        <div className="org-sub truncate">
          {me.user.name}
          {me.active?.profile.handle ? ` · @${me.active.profile.handle}` : ''}
        </div>
      </div>
    </div>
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
    return <div className="list list-empty">{query ? t('common.noResults') : t('chat.noConversations')}</div>;
  }
  return (
    <div className="list">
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

  return (
    <button className={`list-item${active ? ' active' : ''}`} onClick={() => navigate(`/c/${c.id}`)}>
      <Avatar
        name={title}
        src={conversationAvatar(c, userId, members)}
        seed={c.id}
        online={online}
        size={48}
        icon={c.type === 'channel' ? <Icon name="megaphone" /> : c.type === 'group' ? <Icon name="users" /> : undefined}
      />
      <div className="body">
        <div className="top">
          <span className="title truncate">{title}</span>
          <span className="time">{listTime(c.lastMessageAt)}</span>
        </div>
        <div className="bottom">
          {typing ? (
            <span className="preview typing truncate">{typing}</span>
          ) : (
            <span className="preview truncate">
              {failed && <Icon name="alert" size={14} style={{ color: 'var(--danger)', verticalAlign: -2, marginInlineEnd: 4 }} />}
              {last ? senderPrefix + messagePreview(last, t, userId) : t('chat.noMessages')}
            </span>
          )}
          {c.unreadCount > 0 && !active && <span className="badge">{c.unreadCount > 99 ? '99+' : c.unreadCount}</span>}
        </div>
      </div>
    </button>
  );
});
