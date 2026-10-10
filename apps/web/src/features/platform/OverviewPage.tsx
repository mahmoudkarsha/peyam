import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon } from '@/components/Icon';
import { ErrorState, PageHeader, RefreshButton, StatCard } from '../admin/shared';
import { usePlatformStats } from './api';

export function OverviewPage() {
  const { t } = useTranslation();
  const stats = usePlatformStats();

  return (
    <>
      <PageHeader title={t('platform.overview.title')}>
        <RefreshButton onClick={() => void stats.refetch()} busy={stats.isFetching} />
      </PageHeader>
      {stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
      ) : (
        <div className="stats">
          <StatCard icon="building" label={t('platform.overview.orgs')} value={stats.data?.orgs} />
          <StatCard icon="users" label={t('platform.overview.users')} value={stats.data?.users} />
          <StatCard icon="bolt" label={t('platform.overview.online')} value={stats.data?.online} />
          <StatCard icon="mail" label={t('platform.overview.messages24h')} value={stats.data?.messages24h} />
        </div>
      )}
      <div className="adm-links">
        <Link to="/platform/orgs" className="card adm-link">
          <Icon name="building" />
          <span className="adm-user-meta">
            <strong>{t('platform.nav.orgs')}</strong>
            <span className="muted">{t('platform.overview.orgsLink')}</span>
          </span>
        </Link>
        <Link to="/platform/users" className="card adm-link">
          <Icon name="users" />
          <span className="adm-user-meta">
            <strong>{t('platform.nav.users')}</strong>
            <span className="muted">{t('platform.overview.usersLink')}</span>
          </span>
        </Link>
      </div>
    </>
  );
}
