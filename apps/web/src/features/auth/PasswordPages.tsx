import { ArrowLeftIcon, MailCheckIcon } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { authClient, unwrap } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { AuthAlert, AuthLayout } from './AuthLayout';

function BackToSignIn() {
  const { t } = useTranslation();
  return (
    <Link to="/login" className="mt-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeftIcon className="size-4 rtl:-scale-x-100" />
      {t('auth.backToSignIn')}
    </Link>
  );
}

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
    <AuthLayout title={t('auth.resetTitle')} description={sent ? undefined : t('auth.resetIntro')}>
      {sent ? (
        <div className="flex items-start gap-3 rounded-xl border bg-card p-4">
          <MailCheckIcon className="mt-0.5 size-5 shrink-0 text-success" />
          <p className="text-sm">{t('auth.resetSent')}</p>
        </div>
      ) : (
        <form onSubmit={submit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="email">{t('auth.email')}</FieldLabel>
              <Input id="email" type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-10" />
            </Field>
            {error && <AuthAlert>{error}</AuthAlert>}
            <Button type="submit" size="lg" className="h-10 w-full" disabled={busy}>
              {busy && <Spinner />}
              {t('auth.sendResetLink')}
            </Button>
          </FieldGroup>
        </form>
      )}
      <BackToSignIn />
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
        <AuthAlert tone="success">{t('auth.passwordSet')}</AuthAlert>
      ) : (
        <form onSubmit={submit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="pw">{t('auth.newPassword')}</FieldLabel>
              <Input id="pw" type="password" minLength={8} required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-10" />
              <FieldDescription>{t('auth.passwordHint')}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="pw2">{t('auth.confirmPassword')}</FieldLabel>
              <Input id="pw2" type="password" minLength={8} required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="h-10" />
            </Field>
            {error && <AuthAlert>{error}</AuthAlert>}
            <Button type="submit" size="lg" className="h-10 w-full" disabled={busy || !token}>
              {busy && <Spinner />}
              {t('auth.savePassword')}
            </Button>
          </FieldGroup>
        </form>
      )}
    </AuthLayout>
  );
}
