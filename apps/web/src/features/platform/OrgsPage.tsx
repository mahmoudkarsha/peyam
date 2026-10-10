import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Icon } from '@/components/Icon';
import { EmptyState, ErrorState, Loading, PageHeader, RefreshButton } from '../admin/shared';
import { useOrgs } from './api';
import { CreateOrgModal } from './CreateOrgModal';

export function OrgsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const orgs = useOrgs();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = orgs.data ?? [];
    return q ? list.filter((o) => o.name.toLowerCase().includes(q) || o.slug.includes(q)) : list;
  }, [orgs.data, search]);

  const open = (id: string) => navigate(`/platform/orgs/${encodeURIComponent(id)}`);

  return (
    <>
      <PageHeader title={t('platform.orgs.title')}>
        <RefreshButton onClick={() => void orgs.refetch()} busy={orgs.isFetching} />
        <button className="btn sm" onClick={() => setCreating(true)}>
          <Icon name="plus" size={16} />
          {t('platform.orgs.create')}
        </button>
      </PageHeader>
      <div className="adm-toolbar">
        <input
          className="input"
          type="search"
          placeholder={t('platform.orgs.searchPlaceholder')}
          aria-label={t('common.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {orgs.isPending ? (
        <Loading />
      ) : orgs.isError ? (
        <ErrorState error={orgs.error} onRetry={() => void orgs.refetch()} />
      ) : (
        <div className="card adm-table-wrap">
          {filtered.length === 0 ? (
            <EmptyState>{search ? t('common.noResults') : t('platform.orgs.empty')}</EmptyState>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>{t('platform.orgs.name')}</th>
                  <th>{t('platform.orgs.slug')}</th>
                  <th>{t('platform.orgs.members')}</th>
                  <th>{t('platform.orgs.createdAt')}</th>
                  <th>{t('platform.orgs.status')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr
                    key={o.id}
                    className="adm-clickable"
                    tabIndex={0}
                    onClick={() => open(o.id)}
                    onKeyDown={(e) => e.key === 'Enter' && open(o.id)}
                  >
                    <td>
                      <strong>{o.name}</strong>
                    </td>
                    <td className="muted" dir="ltr" style={{ textAlign: 'start' }}>
                      {o.slug}
                    </td>
                    <td>{o.memberCount}</td>
                    <td className="adm-nowrap">{dayjs(o.createdAt).format('YYYY-MM-DD')}</td>
                    <td>
                      <span className={o.suspended ? 'pill bad' : 'pill ok'}>
                        {o.suspended ? t('platform.orgs.suspended') : t('platform.orgs.active')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      {creating && <CreateOrgModal onClose={() => setCreating(false)} onCreated={(org) => open(org.id)} />}
    </>
  );
}
