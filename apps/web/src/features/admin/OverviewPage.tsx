import { ActivityIcon, ArrowRightIcon, type LucideIcon, MessageSquareIcon, MessagesSquareIcon, SettingsIcon, UserPlusIcon, UsersIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useSession } from '@/stores/session';
import { useOrgStats } from './api';
import { ErrorState, PageHeader, RefreshButton, StatCard } from './shared';

const LINKS: { to: string; icon: LucideIcon; key: string }[] = [
  { to: '/admin/members', icon: UsersIcon, key: 'members' },
  { to: '/admin/invitations', icon: UserPlusIcon, key: 'invitations' },
  { to: '/admin/settings', icon: SettingsIcon, key: 'settings' },
];

export function OverviewPage() {
  const { t } = useTranslation();
  const orgName = useSession((s) => s.me?.active?.org?.name ?? '');
  const stats = useOrgStats();

  return (
    <>
      <PageHeader title={t('admin.overview.title', { org: orgName })}>
        <RefreshButton onClick={() => void stats.refetch()} busy={stats.isFetching} />
      </PageHeader>
      {stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="stats">
          <StatCard icon={UsersIcon} label={t('admin.overview.members')} value={stats.data?.members} />
          <StatCard icon={ActivityIcon} tone="success" label={t('admin.overview.online')} value={stats.data?.online} />
          <StatCard icon={MessagesSquareIcon} tone="muted" label={t('admin.overview.conversations')} value={stats.data?.conversations} />
          <StatCard icon={MessageSquareIcon} tone="warning" label={t('admin.overview.messages24h')} value={stats.data?.messages24h} />
        </div>
      )}
      <section>
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">{t('admin.overview.quickLinks')}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {LINKS.map((l) => (
            <Link
              key={l.key}
              to={l.to}
              className="group flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-primary/5"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <l.icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{t(`admin.nav.${l.key}`)}</span>
                <span className="block truncate text-sm text-muted-foreground">{t(`admin.overview.links.${l.key}`)}</span>
              </span>
              <ArrowRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" />
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
