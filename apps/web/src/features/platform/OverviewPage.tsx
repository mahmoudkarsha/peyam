import { ActivityIcon, ArrowRightIcon, BuildingIcon, MessageSquareIcon, UsersIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ErrorState, PageHeader, RefreshButton, StatCard } from '../admin/shared';
import { usePlatformStats } from './api';

export function OverviewPage() {
  const { t } = useTranslation();
  const stats = usePlatformStats();
  const links = [
    { to: '/platform/orgs', icon: BuildingIcon, title: t('platform.nav.orgs'), body: t('platform.overview.orgsLink') },
    { to: '/platform/users', icon: UsersIcon, title: t('platform.nav.users'), body: t('platform.overview.usersLink') },
  ];

  return (
    <>
      <PageHeader title={t('platform.overview.title')}>
        <RefreshButton onClick={() => void stats.refetch()} busy={stats.isFetching} />
      </PageHeader>
      {stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="stats">
          <StatCard icon={BuildingIcon} label={t('platform.overview.orgs')} value={stats.data?.orgs} />
          <StatCard icon={UsersIcon} tone="muted" label={t('platform.overview.users')} value={stats.data?.users} />
          <StatCard icon={ActivityIcon} tone="success" label={t('platform.overview.online')} value={stats.data?.online} />
          <StatCard icon={MessageSquareIcon} tone="warning" label={t('platform.overview.messages24h')} value={stats.data?.messages24h} />
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {links.map((l) => (
          <Link
            key={l.to}
            to={l.to}
            className="group flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-primary/5"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <l.icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{l.title}</span>
              <span className="block truncate text-sm text-muted-foreground">{l.body}</span>
            </span>
            <ArrowRightIcon className="size-4 text-muted-foreground rtl:-scale-x-100" />
          </Link>
        ))}
      </div>
    </>
  );
}
