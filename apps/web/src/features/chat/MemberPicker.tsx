import { SearchIcon, UserRoundPlusIcon } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MemberProfile } from '@messenger/shared';
import { UserAvatar } from '@/components/app/user-avatar';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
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

  const addByHandle = async (e: Pick<FormEvent, 'preventDefault' | 'stopPropagation'>) => {
    e.preventDefault();
    e.stopPropagation();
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
    <div className="space-y-2" data-testid="member-picker">
      {/* Not a nested <form>: the picker usually sits inside one. */}
      <div className="flex gap-2">
        <Input
          placeholder={t('contacts.addPlaceholder')}
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handle.trim() && void addByHandle(e)}
          aria-invalid={Boolean(error) || undefined}
        />
        <Button type="button" variant="secondary" size="icon-lg" disabled={!handle.trim()} onClick={(e) => void addByHandle(e)} aria-label={t('contacts.add')}>
          <UserRoundPlusIcon />
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput placeholder={t('common.search')} value={filter} onChange={(e) => setFilter(e.target.value)} />
      </InputGroup>
      <div className="max-h-60 overflow-y-auto rounded-lg border p-1 scrollbar-thin">
        {people.length === 0 && <p className="p-3 text-sm text-muted-foreground">{t('contacts.empty')}</p>}
        {people.map((p) => (
          <label
            key={p.id}
            className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 hover:bg-muted has-data-[state=checked]:bg-accent/60"
          >
            <Checkbox checked={selected.includes(p.id)} onCheckedChange={() => toggle(p.id)} />
            <UserAvatar name={p.name} src={members[p.id]?.image} seed={p.id} size={32} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">{p.name}</span>
              {p.handle && <span className="block truncate text-xs text-muted-foreground"><bdi>@{p.handle}</bdi></span>}
            </span>
          </label>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{t('groups.selected', { count: selected.length })}</p>
    </div>
  );
}
