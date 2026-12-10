import { useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { BanIcon, CircleCheckIcon, EllipsisIcon, LogOutIcon, ShieldIcon, ShieldOffIcon, UserRoundCogIcon } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppDialog, ConfirmDialog } from '@/components/app/dialogs';
import { UserAvatar } from '@/components/app/user-avatar';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { TableCell, TableRow } from '@/components/ui/table';
import { authClient, unwrap } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/stores/toasts';
import { FormError, StatusBadge } from '../admin/shared';
import { platformKeys } from './api';

export interface PlatformUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role?: string | null;
  banned?: boolean | null;
  banReason?: string | null;
  createdAt: string | Date;
}

type Dialog = 'ban' | 'unban' | 'role' | 'revoke' | 'impersonate' | null;

export const isPlatformAdminRole = (role?: string | null) =>
  !!role && role.split(',').map((r) => r.trim()).includes('admin');

function BanModal({ user, onClose, onDone }: { user: PlatformUser; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await unwrap(authClient.admin.banUser({ userId: user.id, banReason: reason.trim() || undefined }));
      toast(t('platform.users.banned', { name: user.name }), 'success');
      onDone();
      onClose();
    } catch (err) {
      setError(errorMessage(err, t));
      setBusy(false);
    }
  };

  return (
    <AppDialog title={t('platform.users.banTitle', { name: user.name })} description={t('platform.users.banBody')} onClose={onClose} size="sm">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field>
          <FieldLabel htmlFor="ban-reason">{t('platform.users.banReason')}</FieldLabel>
          <Input id="ban-reason" value={reason} maxLength={200} autoFocus onChange={(e) => setReason(e.target.value)} />
        </Field>
        {error && <FormError>{error}</FormError>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="destructive" disabled={busy} data-testid="confirm-ban">
            {busy && <Spinner />}
            {t('platform.users.ban')}
          </Button>
        </DialogFooter>
      </form>
    </AppDialog>
  );
}

export function UserRow({ user: u, isSelf }: { user: PlatformUser; isSelf: boolean }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<Dialog>(null);
  const isAdmin = isPlatformAdminRole(u.role);
  const close = () => setDialog(null);
  const refresh = () => void qc.invalidateQueries({ queryKey: platformKeys.usersAll });

  /** Runs a Better Auth admin call, toasting success/failure (errors are not re-thrown). */
  const run = async (fn: () => Promise<unknown>, success: string) => {
    try {
      await fn();
      toast(success, 'success');
      refresh();
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    }
  };

  const impersonate = async () => {
    try {
      await unwrap(authClient.admin.impersonateUser({ userId: u.id }));
      window.location.assign('/');
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    }
  };

  return (
    <TableRow data-testid="user-row">
      <TableCell className="ps-4">
        <div className="flex min-w-0 items-center gap-3">
          <UserAvatar name={u.name} src={u.image} seed={u.id} size={36} />
          <div className="min-w-0">
            <div className="truncate font-medium">
              {u.name}
              {isSelf && <span className="font-normal text-muted-foreground"> ({t('admin.members.you')})</span>}
            </div>
            <div className="truncate text-start text-xs text-muted-foreground" dir="ltr">
              {u.email}
            </div>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1.5">
          {isAdmin && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              <ShieldIcon className="size-3" />
              {t('platform.users.platformAdmin')}
            </span>
          )}
          {u.banned ? (
            <span title={u.banReason ?? undefined}>
              <StatusBadge tone="bad">{t('platform.users.bannedPill')}</StatusBadge>
            </span>
          ) : (
            !isAdmin && <StatusBadge tone="ok">{t('platform.users.activePill')}</StatusBadge>
          )}
        </div>
      </TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground">{dayjs(u.createdAt).format('YYYY-MM-DD')}</TableCell>
      <TableCell className="pe-4 text-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" disabled={isSelf} aria-label={t('common.actions')} data-testid="user-actions">
              <EllipsisIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-52">
            <DropdownMenuItem onSelect={() => setDialog('role')} data-action="toggle-admin">
              {isAdmin ? <ShieldOffIcon /> : <ShieldIcon />}
              {isAdmin ? t('platform.users.removeAdmin') : t('platform.users.makeAdmin')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setDialog('revoke')} data-action="revoke-sessions">
              <LogOutIcon className="rtl:-scale-x-100" />
              {t('platform.users.revokeSessions')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!!u.banned} onSelect={() => setDialog('impersonate')} data-action="impersonate">
              <UserRoundCogIcon />
              {t('platform.users.impersonate')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {u.banned ? (
              <DropdownMenuItem onSelect={() => setDialog('unban')} data-action="unban">
                <CircleCheckIcon />
                {t('platform.users.unban')}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem variant="destructive" onSelect={() => setDialog('ban')} data-action="ban">
                <BanIcon />
                {t('platform.users.ban')}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        {dialog === 'ban' && <BanModal user={u} onClose={close} onDone={refresh} />}
        {dialog === 'unban' && (
          <ConfirmDialog
            title={t('platform.users.unbanTitle', { name: u.name })}
            confirmLabel={t('platform.users.unban')}
            onConfirm={() =>
              run(() => unwrap(authClient.admin.unbanUser({ userId: u.id })), t('platform.users.unbanned', { name: u.name }))
            }
            onClose={close}
          />
        )}
        {dialog === 'role' && (
          <ConfirmDialog
            title={isAdmin ? t('platform.users.removeAdminTitle', { name: u.name }) : t('platform.users.makeAdminTitle', { name: u.name })}
            body={isAdmin ? t('platform.users.removeAdminBody') : t('platform.users.makeAdminBody')}
            confirmLabel={isAdmin ? t('platform.users.removeAdmin') : t('platform.users.makeAdmin')}
            danger={!isAdmin}
            onConfirm={() =>
              run(
                () => unwrap(authClient.admin.setRole({ userId: u.id, role: isAdmin ? 'user' : 'admin' })),
                t('platform.users.roleUpdated', { name: u.name }),
              )
            }
            onClose={close}
          />
        )}
        {dialog === 'revoke' && (
          <ConfirmDialog
            title={t('platform.users.revokeTitle', { name: u.name })}
            body={t('platform.users.revokeBody')}
            confirmLabel={t('platform.users.revokeSessions')}
            onConfirm={() =>
              run(
                () => unwrap(authClient.admin.revokeUserSessions({ userId: u.id })),
                t('platform.users.sessionsRevoked', { name: u.name }),
              )
            }
            onClose={close}
          />
        )}
        {dialog === 'impersonate' && (
          <ConfirmDialog
            title={t('platform.users.impersonateTitle', { name: u.name })}
            body={t('platform.users.impersonateBody')}
            confirmLabel={t('platform.users.impersonate')}
            onConfirm={impersonate}
            onClose={close}
          />
        )}
      </TableCell>
    </TableRow>
  );
}
