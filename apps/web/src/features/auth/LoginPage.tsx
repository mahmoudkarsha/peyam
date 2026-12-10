import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { authClient, unwrap } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { useSession } from '@/stores/session';
import { AuthAlert, AuthLayout } from './AuthLayout';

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
    <AuthLayout title={t('auth.signIn')} description={t('auth.inviteOnly')}>
      {logoutReason && <AuthAlert>{t(`auth.loggedOut.${logoutReason}`, t('auth.loggedOut.revoked'))}</AuthAlert>}
      <form onSubmit={submit} data-testid="login-form">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="email">{t('auth.email')}</FieldLabel>
            <Input id="email" type="email" dir="ltr" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-10" />
          </Field>
          <Field>
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor="password">{t('auth.password')}</FieldLabel>
              <Link to="/forgot-password" className="text-sm text-primary hover:underline">
                {t('auth.forgotPassword')}
              </Link>
            </div>
            <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="h-10" />
          </Field>
          {error && <AuthAlert>{error}</AuthAlert>}
          <Button type="submit" size="lg" className="h-10 w-full" disabled={busy}>
            {busy && <Spinner />}
            {t('auth.signIn')}
          </Button>
        </FieldGroup>
      </form>
    </AuthLayout>
  );
}
