import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AtSignIcon, EllipsisIcon, LogOutIcon, PencilIcon, UserMinusIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ORG_ROLES } from '@messenger/shared';
import { ConfirmDialog } from '@/components/app/dialogs';
import { UserAvatar } from '@/components/app/user-avatar';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TableCell, TableRow } from '@/components/ui/table';
import { lastSeenLabel } from '@/features/chat/helpers';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/stores/toasts';
import { type AdminMember, adminKeys, type OrgRoleName } from './api';
import { EditHandleModal } from './EditHandleModal';
import { StatusBadge } from './shared';

type Dialog = 'handle' | 'revoke' | 'remove' | null;

export function MemberRow({
  member: m,
  isSelf,
  callerIsOwner,
}: {
  member: AdminMember;
  isSelf: boolean;
  callerIsOwner: boolean;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<Dialog>(null);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: adminKeys.members });
    void qc.invalidateQueries({ queryKey: adminKeys.stats });
  };

  const patch = useMutation({
    mutationFn: (body: { role?: OrgRoleName; canCreateGroups?: boolean }) =>
      api(`/members/${encodeURIComponent(m.userId)}`, { method: 'PATCH', body }),
    onSuccess: () => {
      toast(t('admin.members.updated', { name: m.name }), 'success');
      invalidate();
    },
    onError: (err) => toast(errorMessage(err, t), 'error'),
  });

  const targetIsOwner = m.role === 'owner';
  // Admins cannot touch owners; nobody manages themselves here (except the handle).
  const locked = isSelf || (targetIsOwner && !callerIsOwner);
  const roleOptions = ORG_ROLES.filter((r) => callerIsOwner || r !== 'owner' || r === m.role);

  const revoke = async () => {
    try {
      const res = await api<{ revoked: number }>(`/members/${encodeURIComponent(m.userId)}/revoke-sessions`, {
        method: 'POST',
      });
      toast(t('admin.members.sessionsRevoked', { count: res?.revoked ?? 0 }), 'success');
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    }
  };

  const remove = async () => {
    try {
      await api(`/members/${encodeURIComponent(m.userId)}`, { method: 'DELETE' });
      toast(t('admin.members.removed', { name: m.name }), 'success');
      invalidate();
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    }
  };

  return (
    <TableRow data-testid="member-row">
      <TableCell className="ps-4">
        <div className="flex min-w-0 items-center gap-3">
          <UserAvatar name={m.name} src={m.image} seed={m.userId} size={36} online={m.online} />
          <div className="min-w-0">
            <div className="truncate font-medium">
              {m.name}
              {isSelf && <span className="font-normal text-muted-foreground"> ({t('admin.members.you')})</span>}
            </div>
            <div className="truncate text-xs text-muted-foreground">{m.email}</div>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <button
          type="button"
          className="group inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-sm hover:bg-muted"
          onClick={() => setDialog('handle')}
          aria-label={t('admin.members.editHandle')}
          title={t('admin.members.editHandle')}
        >
          {m.handle ? <span><bdi>@{m.handle}</bdi></span> : <span className="text-muted-foreground">—</span>}
          <PencilIcon className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
        </button>
      </TableCell>
      <TableCell>
        <Select
          value={m.role}
          disabled={locked || patch.isPending}
          onValueChange={(v) => patch.mutate({ role: v as OrgRoleName })}
        >
          <SelectTrigger size="sm" className="w-32" aria-label={t('admin.members.role')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {!ORG_ROLES.includes(m.role as OrgRoleName) && <SelectItem value={m.role}>{m.role}</SelectItem>}
            {roleOptions.map((r) => (
              <SelectItem key={r} value={r}>
                {t(`roles.${r}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="whitespace-nowrap">
        {m.online ? (
          <StatusBadge tone="ok">{t('presence.online')}</StatusBadge>
        ) : (
          <span className="text-sm text-muted-foreground">{lastSeenLabel(m.lastSeen, t)}</span>
        )}
      </TableCell>
      <TableCell>
        <Checkbox
          checked={m.canCreateGroups}
          disabled={locked || patch.isPending}
          aria-label={t('admin.members.canCreateGroups')}
          onCheckedChange={(v) => patch.mutate({ canCreateGroups: v === true })}
        />
      </TableCell>
      <TableCell className="pe-4 text-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={t('common.actions')} data-testid="member-actions">
              <EllipsisIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setDialog('handle')}>
              <AtSignIcon /> {t('admin.members.editHandle')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={isSelf} onSelect={() => setDialog('revoke')} data-action="revoke-sessions">
              <LogOutIcon className="rtl:-scale-x-100" /> {t('admin.members.revokeSessions')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" disabled={locked} onSelect={() => setDialog('remove')} data-action="remove-member">
              <UserMinusIcon /> {t('admin.members.remove')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {dialog === 'handle' && <EditHandleModal member={m} onClose={() => setDialog(null)} />}
        {dialog === 'revoke' && (
          <ConfirmDialog
            title={t('admin.members.revokeTitle', { name: m.name })}
            body={t('admin.members.revokeBody')}
            confirmLabel={t('admin.members.revokeSessions')}
            onConfirm={revoke}
            onClose={() => setDialog(null)}
          />
        )}
        {dialog === 'remove' && (
          <ConfirmDialog
            title={t('admin.members.removeTitle', { name: m.name })}
            body={t('admin.members.removeBody')}
            confirmLabel={t('admin.members.remove')}
            danger
            onConfirm={remove}
            onClose={() => setDialog(null)}
          />
        )}
      </TableCell>
    </TableRow>
  );
}
