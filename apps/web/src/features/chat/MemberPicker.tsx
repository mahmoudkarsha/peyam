import { type FormEvent, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MemberProfile } from '@messenger/shared';
import { Icon } from '@/components/Icon';
import { Avatar, errorMessage } from '@/components/ui';
import { api } from '@/lib/api';
import { useChat } from '@/stores/chat';

/** Pick users from local contacts, or verify a handle to add someone new. */
export function MemberPicker({
  selected,
  onChange,
  exclude = [],
}: {
  selected: string[];
  onChange: (ids: string[]) => void;
  exclude?: string[];
}) {
  const { t } = useTranslation();
  const contacts = useChat((s) => s.contacts);
  const members = useChat((s) => s.members);
  const setMember = useChat((s) => s.setMember);
  const addContact = useChat((s) => s.addContact);
  const [filter, setFilter] = useState('');
  const [handle, setHandle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const people = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const ids = new Set([...contacts.map((c) => c.userId), ...selected]);
    return [...ids]
      .filter((id) => !exclude.includes(id))
      .map((id) => ({
        id,
        name: members[id]?.name ?? contacts.find((c) => c.userId === id)?.name ?? id,
        handle: members[id]?.handle ?? contacts.find((c) => c.userId === id)?.handle ?? '',
      }))
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.handle.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [contacts, members, selected, exclude, filter]);

  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  const addByHandle = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const p = await api<MemberProfile>('/contacts/verify', { query: { handle: handle.trim().replace(/^@/, '') } });
      setMember(p);
      await addContact({ userId: p.userId, handle: p.handle ?? handle, name: p.name });
      if (!selected.includes(p.userId) && !exclude.includes(p.userId)) onChange([...selected, p.userId]);
      setHandle('');
    } catch (err) {
      setError(errorMessage(err, t));
    }
  };

  return (
    <div>
      <form className="row" style={{ marginBottom: 8 }} onSubmit={addByHandle}>
        <input className="input" placeholder={t('contacts.addPlaceholder')} value={handle} onChange={(e) => setHandle(e.target.value)} />
        <button className="btn secondary" disabled={!handle.trim()}>
          <Icon name="userPlus" size={18} />
        </button>
      </form>
      {error && <div className="error-text" style={{ marginBottom: 8 }}>{error}</div>}
      <input className="input" style={{ marginBottom: 8 }} placeholder={t('common.search')} value={filter} onChange={(e) => setFilter(e.target.value)} />
      <div className="picker">
        {people.length === 0 && <div className="muted" style={{ padding: 10 }}>{t('contacts.empty')}</div>}
        {people.map((p) => (
          <label key={p.id} className="member-row checkbox">
            <input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} />
            <Avatar name={p.name} src={members[p.id]?.image} seed={p.id} size={32} />
            <div className="body">
              <div className="truncate">{p.name}</div>
              {p.handle && <div className="hint">@{p.handle}</div>}
            </div>
          </label>
        ))}
      </div>
      <div className="hint" style={{ marginTop: 6 }}>{t('groups.selected', { count: selected.length })}</div>
    </div>
  );
}
