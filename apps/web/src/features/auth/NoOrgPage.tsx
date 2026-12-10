import { Building2Icon, ChevronRightIcon, LogOutIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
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
    <AuthLayout title={t('noOrg.title')} description={memberships.length > 0 ? t('noOrg.pick') : t('noOrg.none')}>
      {memberships.length > 0 && (
        <div className="mb-4 flex flex-col gap-2">
          {memberships.map((m) => (
            <button
              key={m.orgId}
              className="flex items-center gap-3 rounded-xl border bg-card p-3 text-start transition-colors hover:bg-muted"
              onClick={() => void switchOrg(m.orgId)}
            >
              <span className="grid size-9 place-items-center rounded-lg bg-primary/10 font-semibold text-primary">
                {(m.name.trim()[0] ?? '?').toUpperCase()}
              </span>
              <span className="flex-1 truncate font-medium">{m.name}</span>
              <ChevronRightIcon className="size-4 text-muted-foreground rtl:-scale-x-100" />
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-2">
        {me?.user.isPlatformAdmin && (
          <Button asChild size="lg" className="h-10">
            <Link to="/platform">
              <Building2Icon /> {t('nav.platform')}
            </Link>
          </Button>
        )}
        <Button variant="ghost" size="lg" className="h-10" onClick={() => void signOut()}>
          <LogOutIcon className="rtl:-scale-x-100" /> {t('auth.signOut')}
        </Button>
      </div>
    </AuthLayout>
  );
}
