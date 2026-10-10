import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { errorMessage } from '@/components/ui';
import { authClient, unwrap } from '@/lib/auth';
import { useSession } from '@/stores/session';
import { AuthLayout } from './AuthLayout';

export function LoginPage() {
  const { t } = useTranslation();
  const load = useSession((s) => s.load);
  const logoutReason = useSession((s) => s.logoutReason);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await unwrap(authClient.signIn.email({ email: email.trim(), password }));
      useSession.setState({ logoutReason: null });
      await load();
    } catch (err) {
      setError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title={t('auth.signIn')}>
      {logoutReason && <p className="error-text">{t(`auth.loggedOut.${logoutReason}`, t('auth.loggedOut.revoked'))}</p>}
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="email">{t('auth.email')}</label>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="password">{t('auth.password')}</label>
          <input
            id="password"
            className="input"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn block" disabled={busy}>
          {busy ? t('common.loading') : t('auth.signIn')}
        </button>
      </form>
      <p style={{ textAlign: 'center', marginBottom: 0 }}>
        <Link to="/forgot-password">{t('auth.forgotPassword')}</Link>
      </p>
      <p className="hint" style={{ textAlign: 'center' }}>
        {t('auth.inviteOnly')}
      </p>
    </AuthLayout>
  );
}
