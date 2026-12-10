import { Trash2Icon, UserRoundPlusIcon } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { ConversationDto, MemberProfile } from '@messenger/shared';
import { ConfirmDialog } from '@/components/app/dialogs';
import { UserAvatar } from '@/components/app/user-avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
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

  const open = (userId: string) =>
    void openDirect(userId, navigate).catch((err) => toast(errorMessage(err, t), 'error'));

  return (
    <div className="flex flex-col gap-0.5">
      <form onSubmit={add} className="mb-2 rounded-xl border bg-background p-2.5" data-testid="add-contact">
        <div className="flex gap-2">
          <Input
            placeholder={t('contacts.addPlaceholder')}
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            aria-label={t('contacts.add')}
            aria-invalid={Boolean(error) || undefined}
            className="h-9"
          />
          <Button size="icon-lg" disabled={busy || !handle.trim()} aria-label={t('contacts.add')}>
            <UserRoundPlusIcon />
          </Button>
        </div>
        {error && <p className="mt-1.5 text-xs text-destructive">{error}</p>}
        <p className="mt-1.5 text-xs text-muted-foreground">{t('contacts.hint')}</p>
      </form>

      {list.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">{t('contacts.empty')}</p>}
      {list.map((c) => (
        <div
          key={c.userId}
          role="button"
          tabIndex={0}
          data-testid="contact-item"
          onClick={() => open(c.userId)}
          onKeyDown={(e) => e.key === 'Enter' && open(c.userId)}
          className="group flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 outline-none transition-colors hover:bg-sidebar-accent/70 focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <UserAvatar name={c.name} src={members[c.userId]?.image} seed={c.userId} online={presence[c.userId]?.online} size={44} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{c.name}</span>
            <span className="block truncate text-[13px] text-muted-foreground"><bdi>@{c.handle}</bdi></span>
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 hover:text-destructive max-md:opacity-100"
            aria-label={t('contacts.remove')}
            onClick={(e) => {
              e.stopPropagation();
              setRemoving(c.userId);
            }}
          >
            <Trash2Icon />
          </Button>
        </div>
      ))}
      {removing && (
        <ConfirmDialog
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
