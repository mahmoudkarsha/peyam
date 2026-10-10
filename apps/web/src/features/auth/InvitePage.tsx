import { useQuery } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import type { InvitationInfo } from '@messenger/shared';
import { errorMessage, FullPageSpinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/stores/session';
import { AuthLayout } from './AuthLayout';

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
        <p className="error-text">{errorMessage(info.error, t)}</p>
        <Link to="/">{t('common.home')}</Link>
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
    <AuthLayout title={t('invite.joinOrg', { org: inv.orgName })}>
      <p className="muted">{t('invite.invitedAs', { email: inv.email, role: t(`roles.${inv.role}`, inv.role) })}</p>

      {me ? (
        me.user.email.toLowerCase() === inv.email.toLowerCase() ? (
          <>
            {error && <p className="error-text">{error}</p>}
            <button className="btn block" disabled={busy} onClick={() => void run(() => api(`/invitations/${token}/accept`, { method: 'POST' }))}>
              {t('invite.accept')}
            </button>
          </>
        ) : (
          <p className="error-text">{t('invite.wrongAccount', { email: me.user.email })}</p>
        )
      ) : inv.userExists ? (
        <>
          <p>{t('invite.signInToAccept')}</p>
          <Link className="btn block" to={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}>
            {t('auth.signIn')}
          </Link>
        </>
      ) : (
        <form onSubmit={register}>
          <div className="field">
            <label htmlFor="name">{t('invite.yourName')}</label>
            <input id="name" className="input" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="pw">{t('auth.password')}</label>
            <input id="pw" className="input" type="password" minLength={8} required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <span className="hint">{t('auth.passwordHint')}</span>
          </div>
          {error && <p className="error-text">{error}</p>}
          <button className="btn block" disabled={busy}>
            {t('invite.createAccount')}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
