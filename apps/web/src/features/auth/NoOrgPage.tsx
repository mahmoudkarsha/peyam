import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useSession } from '@/stores/session';
import { AuthLayout } from './AuthLayout';

/** Signed in, but no active organization (removed, suspended, or none yet). */
export function NoOrgPage() {
  const { t } = useTranslation();
  const me = useSession((s) => s.me);
  const switchOrg = useSession((s) => s.switchOrg);
  const signOut = useSession((s) => s.signOut);
  const memberships = me?.memberships ?? [];

  return (
    <AuthLayout title={t('noOrg.title')}>
      {memberships.length > 0 ? (
        <>
          <p className="muted">{t('noOrg.pick')}</p>
          {memberships.map((m) => (
            <button key={m.orgId} className="btn secondary block" style={{ marginBottom: 8 }} onClick={() => void switchOrg(m.orgId)}>
              {m.name}
            </button>
          ))}
        </>
      ) : (
        <p className="muted">{t('noOrg.none')}</p>
      )}
      {me?.user.isPlatformAdmin && (
        <Link className="btn block" style={{ marginBottom: 8 }} to="/platform">
          {t('nav.platform')}
        </Link>
      )}
      <button className="btn ghost block" onClick={() => void signOut()}>
        {t('auth.signOut')}
      </button>
    </AuthLayout>
  );
}
