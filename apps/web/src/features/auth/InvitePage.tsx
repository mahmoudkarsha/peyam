import { useQuery } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import type { InvitationInfo } from '@messenger/shared';
import { FullPageSpinner } from '@/components/app/dialogs';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useSession } from '@/stores/session';
import { AuthAlert, AuthLayout } from './AuthLayout';

export function InvitePage() {
  const { t } = useTranslation();
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const me = useSession((s) => s.me);
  const load = useSession((s) => s.load);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const info = useQuery({
    queryKey: ['invitation', token],
    queryFn: () => api<InvitationInfo>(`/invitations/${token}`),
    retry: false,
  });

  if (info.isLoading) return <FullPageSpinner />;
  if (info.error || !info.data) {
    return (
      <AuthLayout title={t('invite.title')}>
        <AuthAlert>{errorMessage(info.error, t)}</AuthAlert>
        <Button asChild variant="outline">
          <Link to="/">{t('common.home')}</Link>
        </Button>
      </AuthLayout>
    );
  }
  const inv = info.data;

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
      navigate('/');
    } catch (err) {
      setError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  const register = (e: FormEvent) => {
    e.preventDefault();
    void run(() => api(`/invitations/${token}/register`, { method: 'POST', body: { name: name.trim(), password } }));
  };

  return (
    <AuthLayout
      title={t('invite.joinOrg', { org: inv.orgName })}
      description={t('invite.invitedAs', { email: inv.email, role: t(`roles.${inv.role}`, inv.role) })}
    >
      {me ? (
        me.user.email.toLowerCase() === inv.email.toLowerCase() ? (
          <>
            {error && <AuthAlert>{error}</AuthAlert>}
            <Button size="lg" className="h-10 w-full" disabled={busy} onClick={() => void run(() => api(`/invitations/${token}/accept`, { method: 'POST' }))}>
              {busy && <Spinner />}
              {t('invite.accept')}
            </Button>
          </>
        ) : (
          <AuthAlert>{t('invite.wrongAccount', { email: me.user.email })}</AuthAlert>
        )
      ) : inv.userExists ? (
        <>
          <p className="mb-4 text-sm">{t('invite.signInToAccept')}</p>
          <Button asChild size="lg" className="h-10 w-full">
            <Link to={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}>{t('auth.signIn')}</Link>
          </Button>
        </>
      ) : (
        <form onSubmit={register}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="name">{t('invite.yourName')}</FieldLabel>
              <Input id="name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="h-10" />
            </Field>
            <Field>
              <FieldLabel htmlFor="pw">{t('auth.password')}</FieldLabel>
              <Input id="pw" type="password" minLength={8} required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-10" />
              <FieldDescription>{t('auth.passwordHint')}</FieldDescription>
            </Field>
            {error && <AuthAlert>{error}</AuthAlert>}
            <Button type="submit" size="lg" className="h-10 w-full" disabled={busy}>
              {busy && <Spinner />}
              {t('invite.createAccount')}
            </Button>
          </FieldGroup>
        </form>
      )}
    </AuthLayout>
  );
}
