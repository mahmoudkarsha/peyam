import { useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { type FormEvent, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/Icon';
import { Confirm, errorMessage } from '@/components/ui';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { adminKeys, cancelInvitation, type Invitation, inviteMember, type OrgRoleName, useInvitations } from './api';
import { EmptyState, ErrorState, Loading, PageHeader, RefreshButton } from './shared';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function statusOf(inv: Invitation): string {
  if (inv.status === 'pending' && dayjs(inv.expiresAt).isBefore(dayjs())) return 'expired';
  return inv.status;
}

function StatusPill({ status }: { status: string }) {
  const { t } = useTranslation();
  const cls = status === 'accepted' ? 'pill ok' : status === 'pending' ? 'pill warn' : 'pill bad';
  const known = ['pending', 'accepted', 'rejected', 'canceled', 'expired'].includes(status);
  return <span className={cls}>{known ? t(`admin.invitations.status.${status}`) : status}</span>;
}

function InviteForm({ orgId, isOwner }: { orgId: string; isOwner: boolean }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<OrgRoleName>('member');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!EMAIL_RE.test(value)) {
      setError(t('admin.invitations.invalidEmail'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await inviteMember(value, role, orgId);
      toast(t('admin.invitations.sent', { email: value }), 'success');
      setEmail('');
      void qc.invalidateQueries({ queryKey: adminKeys.invitations(orgId) });
    } catch (err) {
      setError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card adm-section" onSubmit={submit}>
      <h2>{t('admin.invitations.inviteTitle')}</h2>
      <p className="hint">{t('admin.invitations.inviteHint')}</p>
      <div className="adm-form-row">
        <div className="field">
          <label htmlFor="invite-email">{t('auth.email')}</label>
          <input
            id="invite-email"
            className="input"
            type="email"
            autoComplete="off"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="field" style={{ flex: '0 1 160px' }}>
          <label htmlFor="invite-role">{t('admin.members.role')}</label>
          <select
            id="invite-role"
            className="select"
            value={role}
            onChange={(e) => setRole(e.target.value as OrgRoleName)}
          >
            <option value="member">{t('roles.member')}</option>
            <option value="admin">{t('roles.admin')}</option>
            {isOwner && <option value="owner">{t('roles.owner')}</option>}
          </select>
        </div>
        <button type="submit" className="btn" disabled={busy}>
          <Icon name="mail" size={18} />
          {t('admin.invitations.send')}
        </button>
      </div>
      {error && <p className="error-text">{error}</p>}
    </form>
  );
}

function InvitationRow({ inv, orgId }: { inv: Invitation; orgId: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const status = statusOf(inv);
  const refresh = () => qc.invalidateQueries({ queryKey: adminKeys.invitations(orgId) });

  const resend = async () => {
    setBusy(true);
    try {
      const role = (['owner', 'admin', 'member'].includes(inv.role) ? inv.role : 'member') as OrgRoleName;
      await inviteMember(inv.email, role, orgId, true);
      toast(t('admin.invitations.resent', { email: inv.email }), 'success');
      void refresh();
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    try {
      await cancelInvitation(inv.id);
      toast(t('admin.invitations.canceledToast'), 'success');
      void refresh();
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    }
  };

  return (
    <tr>
      <td className="truncate" style={{ maxWidth: 280 }}>
        {inv.email}
      </td>
      <td>{['owner', 'admin', 'member'].includes(inv.role) ? t(`roles.${inv.role}`) : inv.role}</td>
      <td>
        <StatusPill status={status} />
      </td>
      <td className="adm-nowrap" title={dayjs(inv.expiresAt).format('YYYY-MM-DD HH:mm')}>
        {status === 'pending' || status === 'expired' ? dayjs(inv.expiresAt).fromNow() : '—'}
      </td>
      <td>
        <div className="adm-actions">
          {(status === 'pending' || status === 'expired') && (
            <button className="btn ghost sm" disabled={busy} onClick={() => void resend()}>
              <Icon name="refresh" size={15} />
              {t('admin.invitations.resend')}
            </button>
          )}
          {status === 'pending' && (
            <button className="btn ghost sm" disabled={busy} onClick={() => setConfirmCancel(true)}>
              <Icon name="x" size={15} />
              {t('common.cancel')}
            </button>
          )}
        </div>
        {confirmCancel && (
          <Confirm
            title={t('admin.invitations.cancelTitle')}
            body={t('admin.invitations.cancelBody', { email: inv.email })}
            confirmLabel={t('admin.invitations.cancelConfirm')}
            danger
            onConfirm={cancel}
            onClose={() => setConfirmCancel(false)}
          />
        )}
      </td>
    </tr>
  );
}

export function InvitationsPage() {
  const { t } = useTranslation();
  const orgId = useSession((s) => s.me?.active?.org?.id ?? '');
  const isOwner = useSession((s) => s.me?.active?.permissions.isOwner ?? false);
  const invitations = useInvitations(orgId);
  const [showAll, setShowAll] = useState(false);

  const list = useMemo(() => {
    const all = [...(invitations.data ?? [])].sort(
      (a, b) => dayjs(b.createdAt ?? b.expiresAt).valueOf() - dayjs(a.createdAt ?? a.expiresAt).valueOf(),
    );
    return showAll ? all : all.filter((i) => i.status === 'pending');
  }, [invitations.data, showAll]);

  return (
    <>
      <PageHeader title={t('admin.invitations.title')}>
        <RefreshButton onClick={() => void invitations.refetch()} busy={invitations.isFetching} />
      </PageHeader>
      <InviteForm orgId={orgId} isOwner={isOwner} />
      <div className="adm-toolbar">
        <label className="checkbox">
          <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
          {t('admin.invitations.showAll')}
        </label>
      </div>
      {invitations.isPending ? (
        <Loading />
      ) : invitations.isError ? (
        <ErrorState error={invitations.error} onRetry={() => void invitations.refetch()} />
      ) : (
        <div className="card adm-table-wrap">
          {list.length === 0 ? (
            <EmptyState>{t(showAll ? 'admin.invitations.empty' : 'admin.invitations.emptyPending')}</EmptyState>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>{t('auth.email')}</th>
                  <th>{t('admin.members.role')}</th>
                  <th>{t('admin.invitations.statusLabel')}</th>
                  <th>{t('admin.invitations.expires')}</th>
                  <th style={{ textAlign: 'end' }}>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((inv) => (
                  <InvitationRow key={inv.id} inv={inv} orgId={orgId} />
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}
