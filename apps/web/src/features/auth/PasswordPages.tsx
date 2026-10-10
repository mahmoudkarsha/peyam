import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { errorMessage } from '@/components/ui';
import { authClient, unwrap } from '@/lib/auth';
import { AuthLayout } from './AuthLayout';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await unwrap(
        authClient.requestPasswordReset({
          email: email.trim(),
          redirectTo: `${window.location.origin}/reset-password`,
        }),
      );
      setSent(true);
    } catch (err) {
      setError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title={t('auth.resetTitle')}>
      {sent ? (
        <p>{t('auth.resetSent')}</p>
      ) : (
        <form onSubmit={submit}>
          <p className="muted">{t('auth.resetIntro')}</p>
          <div className="field">
            <label htmlFor="email">{t('auth.email')}</label>
            <input id="email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {error && <p className="error-text">{error}</p>}
          <button className="btn block" disabled={busy}>
            {t('auth.sendResetLink')}
          </button>
        </form>
      )}
      <p style={{ textAlign: 'center', marginBottom: 0 }}>
        <Link to="/login">{t('auth.backToSignIn')}</Link>
      </p>
    </AuthLayout>
  );
}

/** Also used to set the first password (new org owners, platform admin bootstrap). */
export function ResetPasswordPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(params.get('error') ? t('auth.invalidLink') : null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password !== confirm) return setError(t('auth.passwordsDontMatch'));
    if (!token) return setError(t('auth.invalidLink'));
    setBusy(true);
    setError(null);
    try {
      await unwrap(authClient.resetPassword({ newPassword: password, token }));
      setDone(true);
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title={t('auth.choosePassword')}>
      {done ? (
        <p>{t('auth.passwordSet')}</p>
      ) : (
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="pw">{t('auth.newPassword')}</label>
            <input id="pw" className="input" type="password" minLength={8} required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <span className="hint">{t('auth.passwordHint')}</span>
          </div>
          <div className="field">
            <label htmlFor="pw2">{t('auth.confirmPassword')}</label>
            <input id="pw2" className="input" type="password" minLength={8} required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          {error && <p className="error-text">{error}</p>}
          <button className="btn block" disabled={busy || !token}>
            {t('auth.savePassword')}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
