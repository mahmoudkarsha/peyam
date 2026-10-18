import { useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/Icon';
import { Avatar, Confirm, errorMessage, Modal } from '@/components/ui';
import { authClient, unwrap } from '@/lib/auth';
import { toast } from '@/stores/toasts';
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
    <Modal title={t('platform.users.banTitle', { name: user.name })} onClose={onClose}>
      <form onSubmit={submit}>
        <p className="muted">{t('platform.users.banBody')}</p>
        <div className="field">
          <label htmlFor="ban-reason">{t('platform.users.banReason')}</label>
          <input
            id="ban-reason"
            className="input"
            value={reason}
            maxLength={200}
            autoFocus
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        {error && <p className="error-text">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn danger" disabled={busy}>
            {t('platform.users.ban')}
          </button>
        </div>
      </form>
    </Modal>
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
    <tr>
      <td>
        <div className="adm-user">
          <Avatar name={u.name} src={u.image} seed={u.id} size={36} />
          <div className="adm-user-meta">
            <span className="truncate">
              {u.name}
              {isSelf && <span className="muted"> ({t('admin.members.you')})</span>}
            </span>
            <span className="muted truncate" dir="ltr" style={{ textAlign: 'start' }}>
              {u.email}
            </span>
          </div>
        </div>
      </td>
      <td>
        <div className="adm-pills">
          {isAdmin && <span className="pill info">{t('platform.users.platformAdmin')}</span>}
          {u.banned ? (
            <span className="pill bad" title={u.banReason ?? undefined}>
              {t('platform.users.bannedPill')}
            </span>
          ) : (
            !isAdmin && <span className="pill ok">{t('platform.users.activePill')}</span>
          )}
        </div>
      </td>
      <td className="adm-nowrap">{dayjs(u.createdAt).format('YYYY-MM-DD')}</td>
      <td>
        <div className="adm-actions">
          <button
            className="icon-btn"
            disabled={isSelf}
            onClick={() => setDialog('role')}
            aria-label={isAdmin ? t('platform.users.removeAdmin') : t('platform.users.makeAdmin')}
            title={isAdmin ? t('platform.users.removeAdmin') : t('platform.users.makeAdmin')}
          >
            <Icon name="shield" size={18} />
          </button>
          <button
            className="icon-btn"
            disabled={isSelf}
            onClick={() => setDialog('revoke')}
            aria-label={t('platform.users.revokeSessions')}
            title={t('platform.users.revokeSessions')}
          >
            <Icon name="logout" size={18} />
          </button>
          <button
            className="icon-btn"
            disabled={isSelf || !!u.banned}
            onClick={() => setDialog('impersonate')}
            aria-label={t('platform.users.impersonate')}
            title={t('platform.users.impersonate')}
          >
            <Icon name="user" size={18} />
          </button>
          <button
            className="icon-btn"
            disabled={isSelf}
            onClick={() => setDialog(u.banned ? 'unban' : 'ban')}
            aria-label={u.banned ? t('platform.users.unban') : t('platform.users.ban')}
            title={u.banned ? t('platform.users.unban') : t('platform.users.ban')}
          >
            <Icon name={u.banned ? 'check' : 'x'} size={18} />
          </button>
        </div>
        {dialog === 'ban' && <BanModal user={u} onClose={close} onDone={refresh} />}
        {dialog === 'unban' && (
          <Confirm
            title={t('platform.users.unbanTitle', { name: u.name })}
            confirmLabel={t('platform.users.unban')}
            onConfirm={() =>
              run(() => unwrap(authClient.admin.unbanUser({ userId: u.id })), t('platform.users.unbanned', { name: u.name }))
            }
            onClose={close}
          />
        )}
        {dialog === 'role' && (
          <Confirm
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
          <Confirm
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
          <Confirm
            title={t('platform.users.impersonateTitle', { name: u.name })}
            body={t('platform.users.impersonateBody')}
            confirmLabel={t('platform.users.impersonate')}
            onConfirm={impersonate}
            onClose={close}
          />
        )}
      </td>
    </tr>
  );
}
