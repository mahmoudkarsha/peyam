import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon, type IconName } from '@/components/Icon';
import { useSession } from '@/stores/session';
import { useOrgStats } from './api';
import { ErrorState, PageHeader, RefreshButton, StatCard } from './shared';

const LINKS: { to: string; icon: IconName; key: string }[] = [
  { to: '/admin/members', icon: 'users', key: 'members' },
  { to: '/admin/invitations', icon: 'userPlus', key: 'invitations' },
  { to: '/admin/settings', icon: 'settings', key: 'settings' },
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
        <div className="stats">
          <StatCard icon="users" label={t('admin.overview.members')} value={stats.data?.members} />
          <StatCard icon="bolt" label={t('admin.overview.online')} value={stats.data?.online} />
          <StatCard icon="chat" label={t('admin.overview.conversations')} value={stats.data?.conversations} />
          <StatCard icon="mail" label={t('admin.overview.messages24h')} value={stats.data?.messages24h} />
        </div>
      )}
      <h2 style={{ fontSize: 16 }}>{t('admin.overview.quickLinks')}</h2>
      <div className="adm-links">
        {LINKS.map((l) => (
          <Link key={l.key} to={l.to} className="card adm-link">
            <Icon name={l.icon} />
            <span className="adm-user-meta">
              <strong>{t(`admin.nav.${l.key}`)}</strong>
              <span className="muted">{t(`admin.overview.links.${l.key}`)}</span>
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
