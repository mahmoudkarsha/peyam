import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { ConversationDto, FileDto, MessageDto } from '@messenger/shared';
import { Icon } from '@/components/Icon';
import { Avatar, Confirm, errorMessage, Modal } from '@/components/ui';
import { api, uploadFile } from '@/lib/api';
import { useChat } from '@/stores/chat';
import { toast } from '@/stores/toasts';
import { conversationAvatar, conversationTitle, lastSeenLabel, peerId } from './helpers';
import { MemberPicker } from './MemberPicker';

/** Downloads the whole conversation as JSON (pages through the history API). */
async function exportConversation(conv: ConversationDto, title: string, members: Record<string, { name: string }>) {
  const all: MessageDto[] = [];
  let beforeSeq: number | undefined;
  for (;;) {
    const page = await api<MessageDto[]>(`/conversations/${conv.id}/messages`, { query: { limit: 200, beforeSeq } });
    all.unshift(...page);
    if (page.length < 200) break;
    beforeSeq = page[0]!.seq;
  }
  const data = {
    exportedAt: new Date().toISOString(),
    conversation: { id: conv.id, type: conv.type, title },
    messages: all.map((m) => ({
      at: m.createdAt,
      from: members[m.senderId]?.name ?? m.senderId,
      type: m.type,
      text: m.text,
      file: m.file?.name ?? null,
      deleted: Boolean(m.deletedAt),
      edited: Boolean(m.editedAt),
    })),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.replace(/[^\p{L}\p{N}._-]+/gu, '_') || 'chat'}-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ExportButton({ conv }: { conv: ConversationDto }) {
  const { t } = useTranslation();
  const userId = useChat((s) => s.userId);
  const members = useChat((s) => s.members);
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="btn sm ghost"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await exportConversation(conv, conversationTitle(conv, userId, members, t), members);
        } catch (err) {
          toast(errorMessage(err, t), 'error');
        } finally {
          setBusy(false);
        }
      }}
    >
      <Icon name="download" size={16} /> {t('chat.export')}
    </button>
  );
}

export function ConversationInfo({ conversationId, onClose }: { conversationId: string; onClose: () => void }) {
  const { t } = useTranslation();
  const conv = useChat((s) => s.conversations[conversationId]);
  if (!conv) return null;
  return (
    <Modal title={conv.type === 'direct' ? t('chat.contactInfo') : conv.type === 'channel' ? t('groups.channelInfo') : t('groups.groupInfo')} onClose={onClose}>
      {conv.type === 'direct' ? <DirectInfo conv={conv} /> : <GroupInfo conv={conv} onClose={onClose} />}
      <div style={{ marginTop: 12, textAlign: 'end' }}>
        <ExportButton conv={conv} />
      </div>
    </Modal>
  );
}

function DirectInfo({ conv }: { conv: ConversationDto }) {
  const { t } = useTranslation();
  const userId = useChat((s) => s.userId);
  const peer = peerId(conv, userId);
  const profile = useChat((s) => (peer ? s.members[peer] : undefined));
  const presence = useChat((s) => (peer ? s.presence[peer] : undefined));
  const isContact = useChat((s) => s.contacts.some((c) => c.userId === peer));
  const addContact = useChat((s) => s.addContact);
  if (!peer) return null;
  return (
    <div style={{ textAlign: 'center' }}>
      <div className="center" style={{ marginBottom: 12 }}>
        <Avatar name={profile?.name ?? '?'} src={profile?.image} seed={peer} size={96} online={presence?.online} />
      </div>
      <h2 style={{ marginBottom: 2 }}>{profile?.name}</h2>
      {profile?.handle && <div className="muted">@{profile.handle}</div>}
      <div className="muted" style={{ marginTop: 4 }}>
        {presence?.online ? t('presence.online') : lastSeenLabel(presence?.lastSeen ?? null, t)}
      </div>
      {profile?.bio && <p style={{ whiteSpace: 'pre-wrap' }}>{profile.bio}</p>}
      {!isContact && profile && (
        <button
          className="btn secondary"
          style={{ marginTop: 12 }}
          onClick={() => void addContact({ userId: peer, handle: profile.handle ?? '', name: profile.name }).then(() => toast(t('contacts.added', { name: profile.name }), 'success'))}
        >
          <Icon name="userPlus" size={18} /> {t('contacts.add')}
        </button>
      )}
    </div>
  );
}

function GroupInfo({ conv, onClose }: { conv: ConversationDto; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const userId = useChat((s) => s.userId);
  const members = useChat((s) => s.members);
  const presence = useChat((s) => s.presence);
  const upsert = useChat((s) => s.upsertConversation);
  const removeConversation = useChat((s) => s.removeConversation);
  const isAdmin = conv.myRole === 'admin';
  const [name, setName] = useState(conv.name ?? '');
  const [adding, setAdding] = useState(false);
  const [toAdd, setToAdd] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<null | 'leave' | 'delete' | { remove: string }>(null);
  const title = conversationTitle(conv, userId, members, t);

  const run = async (fn: () => Promise<ConversationDto | void>) => {
    try {
      const res = await fn();
      if (res) upsert(res);
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    }
  };

  const changeAvatar = async (file: File) => {
    await run(async () => {
      const dto = await uploadFile<FileDto>(file, file.name, 'conversation-avatar');
      return api<ConversationDto>(`/conversations/${conv.id}`, { method: 'PATCH', body: { avatarFileId: dto.fileId } });
    });
  };

  const sorted = [...conv.members].sort((a, b) =>
    a.role === b.role ? (members[a.userId]?.name ?? '').localeCompare(members[b.userId]?.name ?? '') : a.role === 'admin' ? -1 : 1,
  );

  return (
    <div>
      <div className="row" style={{ marginBottom: 16 }}>
        <label style={{ cursor: isAdmin ? 'pointer' : 'default' }}>
          <Avatar name={title} src={conversationAvatar(conv, userId, members)} seed={conv.id} size={64}
            icon={conv.type === 'channel' ? <Icon name="megaphone" /> : <Icon name="users" />} />
          {isAdmin && <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && void changeAvatar(e.target.files[0])} />}
        </label>
        <div style={{ flex: 1 }}>
          {isAdmin ? (
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim() && name !== conv.name) {
                  void run(() => api<ConversationDto>(`/conversations/${conv.id}`, { method: 'PATCH', body: { name: name.trim() } }));
                }
              }}
            >
              <input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
              <button className="btn secondary" disabled={!name.trim() || name === conv.name}>{t('common.save')}</button>
            </form>
          ) : (
            <h2 style={{ margin: 0 }}>{title}</h2>
          )}
          <div className="muted">
            {t(conv.type === 'channel' ? 'chat.subscribers' : 'chat.members', { count: conv.memberCount })}
          </div>
        </div>
      </div>

      <div className="row" style={{ marginBottom: 6 }}>
        <strong className="spacer">{t('groups.members')}</strong>
        {isAdmin && (
          <button className="btn sm secondary" onClick={() => setAdding((v) => !v)}>
            <Icon name="userPlus" size={16} /> {t('groups.addMembers')}
          </button>
        )}
      </div>

      {adding && (
        <div className="card" style={{ padding: 12, marginBottom: 12 }}>
          <MemberPicker selected={toAdd} onChange={setToAdd} exclude={conv.members.map((m) => m.userId)} />
          <div className="modal-actions">
            <button
              className="btn"
              disabled={toAdd.length === 0}
              onClick={() =>
                void run(async () => {
                  const res = await api<ConversationDto>(`/conversations/${conv.id}/members`, { method: 'POST', body: { userIds: toAdd } });
                  setToAdd([]);
                  setAdding(false);
                  return res;
                })
              }
            >
              {t('groups.add')}
            </button>
          </div>
        </div>
      )}

      <div style={{ maxHeight: 320, overflowY: 'auto' }}>
        {sorted.map((m) => {
          const p = members[m.userId];
          const isMe = m.userId === userId;
          return (
            <div key={m.userId} className="member-row">
              <Avatar name={p?.name ?? '?'} src={p?.image} seed={m.userId} size={36} online={presence[m.userId]?.online} />
              <div className="body">
                <div className="truncate">
                  {p?.name ?? t('chat.unknownUser')} {isMe && <span className="muted">({t('chat.you')})</span>}
                </div>
                {p?.handle && <div className="hint">@{p.handle}</div>}
              </div>
              {m.role === 'admin' && <span className="pill info">{t('groups.admin')}</span>}
              {isAdmin && !isMe && (
                <>
                  <button
                    className="btn sm ghost"
                    onClick={() =>
                      void run(() =>
                        api<ConversationDto>(`/conversations/${conv.id}/members/${m.userId}/role`, {
                          method: 'PUT',
                          body: { role: m.role === 'admin' ? 'member' : 'admin' },
                        }),
                      )
                    }
                  >
                    {m.role === 'admin' ? t('groups.demote') : t('groups.promote')}
                  </button>
                  <button className="icon-btn" aria-label={t('groups.remove')} onClick={() => setConfirm({ remove: m.userId })}>
                    <Icon name="x" size={16} />
                  </button>
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="modal-actions" style={{ justifyContent: 'space-between' }}>
        <button className="btn secondary" onClick={() => setConfirm('leave')}>
          <Icon name="logout" size={16} /> {conv.type === 'channel' ? t('groups.leaveChannel') : t('groups.leave')}
        </button>
        {isAdmin && (
          <button className="btn danger" onClick={() => setConfirm('delete')}>
            <Icon name="trash" size={16} /> {t('common.delete')}
          </button>
        )}
      </div>

      {confirm === 'leave' && (
        <Confirm
          title={t('groups.leaveTitle')}
          confirmLabel={t('groups.leave')}
          danger
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            await api(`/conversations/${conv.id}/members/${userId}`, { method: 'DELETE' });
            removeConversation(conv.id);
            onClose();
            navigate('/');
          }}
        />
      )}
      {confirm === 'delete' && (
        <Confirm
          title={t('groups.deleteTitle')}
          body={t('groups.deleteBody')}
          confirmLabel={t('common.delete')}
          danger
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            await api(`/conversations/${conv.id}`, { method: 'DELETE' });
            removeConversation(conv.id);
            onClose();
            navigate('/');
          }}
        />
      )}
      {confirm && typeof confirm === 'object' && (
        <Confirm
          title={t('groups.removeTitle', { name: members[confirm.remove]?.name ?? '' })}
          confirmLabel={t('groups.remove')}
          danger
          onClose={() => setConfirm(null)}
          onConfirm={() => run(() => api(`/conversations/${conv.id}/members/${confirm.remove}`, { method: 'DELETE' }).then(() => undefined))}
        />
      )}
    </div>
  );
}
