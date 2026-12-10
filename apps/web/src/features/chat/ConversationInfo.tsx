import {
  CameraIcon,
  DownloadIcon,
  EllipsisIcon,
  LogOutIcon,
  MegaphoneIcon,
  ShieldCheckIcon,
  Trash2Icon,
  UserMinusIcon,
  UserRoundPlusIcon,
  UsersIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { ConversationDto, FileDto, MessageDto } from '@messenger/shared';
import { ConfirmDialog } from '@/components/app/dialogs';
import { useDir } from '@/components/app/providers';
import { UserAvatar } from '@/components/app/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Spinner } from '@/components/ui/spinner';
import { api, uploadFile } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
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
    <Button
      variant="ghost"
      className="w-full justify-start"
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
      {busy ? <Spinner /> : <DownloadIcon />} {t('chat.export')}
    </Button>
  );
}

/** Contact / group / channel details in a side sheet. */
export function ConversationInfo({
  conversationId,
  open,
  onClose,
}: {
  conversationId: string;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const dir = useDir();
  const conv = useChat((s) => s.conversations[conversationId]);
  if (!conv) return null;
  const title =
    conv.type === 'direct' ? t('chat.contactInfo') : conv.type === 'channel' ? t('groups.channelInfo') : t('groups.groupInfo');
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side={dir === 'rtl' ? 'left' : 'right'}
        className="w-full gap-0 sm:max-w-md"
        data-testid="conversation-info"
      >
        <SheetHeader className="border-b">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription className="sr-only">{title}</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 scrollbar-thin">
          {conv.type === 'direct' ? <DirectInfo conv={conv} /> : <GroupInfo conv={conv} onClose={onClose} />}
        </div>
        <div className="border-t p-2">
          <ExportButton conv={conv} />
        </div>
      </SheetContent>
    </Sheet>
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
    <div className="flex flex-col items-center pt-4 text-center">
      <UserAvatar name={profile?.name ?? '?'} src={profile?.image} seed={peer} size={104} online={presence?.online} />
      <h2 className="mt-4 text-xl font-semibold">{profile?.name}</h2>
      {profile?.handle && <div className="text-sm text-muted-foreground"><bdi>@{profile.handle}</bdi></div>}
      <div className={presence?.online ? 'mt-1 text-sm text-success' : 'mt-1 text-sm text-muted-foreground'}>
        {presence?.online ? t('presence.online') : lastSeenLabel(presence?.lastSeen ?? null, t)}
      </div>
      {profile?.bio && (
        <p className="mt-4 w-full rounded-xl bg-muted p-3 text-start text-sm whitespace-pre-wrap">{profile.bio}</p>
      )}
      {!isContact && profile && (
        <Button
          variant="outline"
          className="mt-4"
          onClick={() =>
            void addContact({ userId: peer, handle: profile.handle ?? '', name: profile.name }).then(() =>
              toast(t('contacts.added', { name: profile.name }), 'success'),
            )
          }
        >
          <UserRoundPlusIcon /> {t('contacts.add')}
        </Button>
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
  const avatar = (
    <UserAvatar
      name={title}
      src={conversationAvatar(conv, userId, members)}
      seed={conv.id}
      size={88}
      icon={conv.type === 'channel' ? <MegaphoneIcon /> : <UsersIcon />}
    />
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-3 pt-2 text-center">
        {isAdmin ? (
          <label className="group relative cursor-pointer rounded-full" title={t('profile.changePhoto')}>
            {avatar}
            <span className="absolute inset-0 grid place-items-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              <CameraIcon className="size-5" />
            </span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              aria-label={t('profile.changePhoto')}
              onChange={(e) => e.target.files?.[0] && void changeAvatar(e.target.files[0])}
            />
          </label>
        ) : (
          avatar
        )}
        {isAdmin ? (
          <form
            className="flex w-full gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim() && name !== conv.name) {
                void run(() => api<ConversationDto>(`/conversations/${conv.id}`, { method: 'PATCH', body: { name: name.trim() } }));
              }
            }}
          >
            <Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} aria-label={t('groups.name')} />
            <Button type="submit" variant="secondary" disabled={!name.trim() || name === conv.name}>
              {t('common.save')}
            </Button>
          </form>
        ) : (
          <h2 className="text-xl font-semibold">{title}</h2>
        )}
        <div className="text-sm text-muted-foreground">
          {t(conv.type === 'channel' ? 'chat.subscribers' : 'chat.members', { count: conv.memberCount })}
        </div>
      </div>

      <Separator />

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">{t('groups.members')}</h3>
          {isAdmin && (
            <Button size="sm" variant={adding ? 'secondary' : 'outline'} onClick={() => setAdding((v) => !v)}>
              <UserRoundPlusIcon /> {t('groups.addMembers')}
            </Button>
          )}
        </div>

        {adding && (
          <div className="space-y-3 rounded-xl border bg-muted/40 p-3">
            <MemberPicker selected={toAdd} onChange={setToAdd} exclude={conv.members.map((m) => m.userId)} />
            <div className="flex justify-end">
              <Button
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
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-col">
          {sorted.map((m) => {
            const p = members[m.userId];
            const isMe = m.userId === userId;
            return (
              <div key={m.userId} className="flex items-center gap-3 rounded-lg px-1 py-1.5" data-testid="member-row">
                <UserAvatar name={p?.name ?? '?'} src={p?.image} seed={m.userId} size={36} online={presence[m.userId]?.online} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">
                    {p?.name ?? t('chat.unknownUser')}{' '}
                    {isMe && <span className="font-normal text-muted-foreground">({t('chat.you')})</span>}
                  </div>
                  {p?.handle && <div className="truncate text-xs text-muted-foreground"><bdi>@{p.handle}</bdi></div>}
                </div>
                {m.role === 'admin' && (
                  <Badge variant="secondary" className="text-primary">
                    {t('groups.admin')}
                  </Badge>
                )}
                {isAdmin && !isMe && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={t('common.actions')}>
                        <EllipsisIcon />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onSelect={() =>
                          void run(() =>
                            api<ConversationDto>(`/conversations/${conv.id}/members/${m.userId}/role`, {
                              method: 'PUT',
                              body: { role: m.role === 'admin' ? 'member' : 'admin' },
                            }),
                          )
                        }
                      >
                        <ShieldCheckIcon /> {m.role === 'admin' ? t('groups.demote') : t('groups.promote')}
                      </DropdownMenuItem>
                      <DropdownMenuItem variant="destructive" onSelect={() => setConfirm({ remove: m.userId })}>
                        <UserMinusIcon /> {t('groups.remove')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <Separator />

      <div className="flex flex-col gap-1">
        <Button variant="ghost" className="justify-start text-destructive hover:text-destructive" onClick={() => setConfirm('leave')}>
          <LogOutIcon className="rtl:-scale-x-100" /> {conv.type === 'channel' ? t('groups.leaveChannel') : t('groups.leave')}
        </Button>
        {isAdmin && (
          <Button variant="ghost" className="justify-start text-destructive hover:text-destructive" onClick={() => setConfirm('delete')}>
            <Trash2Icon /> {t('common.delete')}
          </Button>
        )}
      </div>

      {confirm === 'leave' && (
        <ConfirmDialog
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
        <ConfirmDialog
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
        <ConfirmDialog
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
