import { type FormEvent, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { ConversationDto, MemberProfile } from '@messenger/shared';
import { Icon } from '@/components/Icon';
import { Avatar, Confirm, errorMessage } from '@/components/ui';
import { api } from '@/lib/api';
import { useChat } from '@/stores/chat';
import { toast } from '@/stores/toasts';

/** Opens (or creates) the direct conversation with a user and navigates to it. */
export async function openDirect(userId: string, navigate: (to: string) => void) {
  const conv = await api<ConversationDto>('/conversations/direct', { method: 'POST', body: { userId } });
  useChat.getState().upsertConversation(conv);
  navigate(`/c/${conv.id}`);
}

export function ContactsPanel({ query }: { query: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const contacts = useChat((s) => s.contacts);
  const members = useChat((s) => s.members);
  const presence = useChat((s) => s.presence);
  const addContact = useChat((s) => s.addContact);
  const removeContact = useChat((s) => s.removeContact);
  const [handle, setHandle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts
      .map((c) => ({ ...c, name: members[c.userId]?.name ?? c.name }))
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.handle.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [contacts, members, query]);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const h = handle.trim().replace(/^@/, '');
    if (!h) return;
    setBusy(true);
    setError(null);
    try {
      const p = await api<MemberProfile>('/contacts/verify', { query: { handle: h } });
      await addContact({ userId: p.userId, handle: p.handle ?? h, name: p.name });
      useChat.getState().setMember(p);
      setHandle('');
      toast(t('contacts.added', { name: p.name }), 'success');
    } catch (err) {
      setError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="list">
      <form onSubmit={add} style={{ padding: '4px 6px 10px' }}>
        <div className="row">
          <input
            className="input"
            placeholder={t('contacts.addPlaceholder')}
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            aria-label={t('contacts.add')}
          />
          <button className="btn" disabled={busy || !handle.trim()} aria-label={t('contacts.add')}>
            <Icon name="userPlus" size={18} />
          </button>
        </div>
        {error && <div className="error-text" style={{ marginTop: 6 }}>{error}</div>}
        <div className="hint" style={{ marginTop: 6 }}>{t('contacts.hint')}</div>
      </form>

      {list.length === 0 && <div className="list-empty">{t('contacts.empty')}</div>}
      {list.map((c) => (
        <div key={c.userId} className="list-item" role="button" tabIndex={0}
          onClick={() => void openDirect(c.userId, navigate).catch((err) => toast(errorMessage(err, t), 'error'))}
          onKeyDown={(e) => e.key === 'Enter' && void openDirect(c.userId, navigate)}
        >
          <Avatar name={c.name} src={members[c.userId]?.image} seed={c.userId} online={presence[c.userId]?.online} size={44} />
          <div className="body">
            <div className="title truncate">{c.name}</div>
            <div className="preview truncate">@{c.handle}</div>
          </div>
          <button
            className="icon-btn"
            aria-label={t('contacts.remove')}
            onClick={(e) => {
              e.stopPropagation();
              setRemoving(c.userId);
            }}
          >
            <Icon name="trash" size={16} />
          </button>
        </div>
      ))}
      {removing && (
        <Confirm
          title={t('contacts.removeTitle')}
          confirmLabel={t('contacts.remove')}
          danger
          onConfirm={() => removeContact(removing)}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  );
}
