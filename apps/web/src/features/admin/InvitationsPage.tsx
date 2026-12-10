import { useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { MailIcon, RotateCwIcon, SendIcon, XIcon } from 'lucide-react';
import { type FormEvent, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/app/dialogs';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { errorMessage } from '@/lib/errors';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { adminKeys, cancelInvitation, type Invitation, inviteMember, type OrgRoleName, useInvitations } from './api';
import { EmptyState, ErrorState, FormError, Loading, PageHeader, RefreshButton, Section, StatusBadge } from './shared';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function statusOf(inv: Invitation): string {
  if (inv.status === 'pending' && dayjs(inv.expiresAt).isBefore(dayjs())) return 'expired';
  return inv.status;
}

function StatusPill({ status }: { status: string }) {
  const { t } = useTranslation();
  const tone = status === 'accepted' ? 'ok' : status === 'pending' ? 'warn' : status === 'canceled' ? 'muted' : 'bad';
  const known = ['pending', 'accepted', 'rejected', 'canceled', 'expired'].includes(status);
  return <StatusBadge tone={tone}>{known ? t(`admin.invitations.status.${status}`) : status}</StatusBadge>;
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
    <Section title={t('admin.invitations.inviteTitle')} description={t('admin.invitations.inviteHint')} icon={MailIcon}>
      <form onSubmit={submit} data-testid="invite-form">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field className="flex-1">
            <FieldLabel htmlFor="invite-email">{t('auth.email')}</FieldLabel>
            <Input
              id="invite-email"
              type="email"
              autoComplete="off"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          <Field className="sm:w-40">
            <FieldLabel htmlFor="invite-role">{t('admin.members.role')}</FieldLabel>
            <Select value={role} onValueChange={(v) => setRole(v as OrgRoleName)}>
              <SelectTrigger id="invite-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="member">{t('roles.member')}</SelectItem>
                <SelectItem value="admin">{t('roles.admin')}</SelectItem>
                {isOwner && <SelectItem value="owner">{t('roles.owner')}</SelectItem>}
              </SelectContent>
            </Select>
          </Field>
          <Button type="submit" disabled={busy} data-testid="invite-send">
            {busy ? <Spinner /> : <SendIcon className="rtl:-scale-x-100" />}
            {t('admin.invitations.send')}
          </Button>
        </div>
        {error && <FormError>{error}</FormError>}
      </form>
    </Section>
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
    <TableRow data-testid="invitation-row">
      <TableCell className="max-w-72 truncate ps-4 font-medium">{inv.email}</TableCell>
      <TableCell>{['owner', 'admin', 'member'].includes(inv.role) ? t(`roles.${inv.role}`) : inv.role}</TableCell>
      <TableCell>
        <StatusPill status={status} />
      </TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground" title={dayjs(inv.expiresAt).format('YYYY-MM-DD HH:mm')}>
        {status === 'pending' || status === 'expired' ? dayjs(inv.expiresAt).fromNow() : '—'}
      </TableCell>
      <TableCell className="pe-4">
        <div className="flex justify-end gap-1">
          {(status === 'pending' || status === 'expired') && (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => void resend()} data-action="resend">
              <RotateCwIcon />
              {t('admin.invitations.resend')}
            </Button>
          )}
          {status === 'pending' && (
            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" disabled={busy} onClick={() => setConfirmCancel(true)} data-action="cancel">
              <XIcon />
              {t('common.cancel')}
            </Button>
          )}
        </div>
        {confirmCancel && (
          <ConfirmDialog
            title={t('admin.invitations.cancelTitle')}
            body={t('admin.invitations.cancelBody', { email: inv.email })}
            confirmLabel={t('admin.invitations.cancelConfirm')}
            danger
            onConfirm={cancel}
            onClose={() => setConfirmCancel(false)}
          />
        )}
      </TableCell>
    </TableRow>
  );
}

export function InvitationsPage() {
  const { t } = useTranslation();
  const showAllId = useId();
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
      <div className="flex items-center gap-2">
        <Switch id={showAllId} checked={showAll} onCheckedChange={setShowAll} data-testid="show-all" />
        <Label htmlFor={showAllId}>{t('admin.invitations.showAll')}</Label>
      </div>
      {invitations.isPending ? (
        <Loading />
      ) : invitations.isError ? (
        <ErrorState error={invitations.error} onRetry={() => void invitations.refetch()} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          {list.length === 0 ? (
            <EmptyState icon={MailIcon}>{t(showAll ? 'admin.invitations.empty' : 'admin.invitations.emptyPending')}</EmptyState>
          ) : (
            <Table data-testid="invitations-table">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="ps-4">{t('auth.email')}</TableHead>
                  <TableHead>{t('admin.members.role')}</TableHead>
                  <TableHead>{t('admin.invitations.statusLabel')}</TableHead>
                  <TableHead>{t('admin.invitations.expires')}</TableHead>
                  <TableHead className="pe-4 text-end">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((inv) => (
                  <InvitationRow key={inv.id} inv={inv} orgId={orgId} />
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      )}
    </>
  );
}
