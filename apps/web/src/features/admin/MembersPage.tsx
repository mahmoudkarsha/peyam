import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSession } from '@/stores/session';
import { type AdminMember, useMembers } from './api';
import { MemberRow } from './MemberRow';
import { EmptyState, ErrorState, Loading, PageHeader, RefreshButton } from './shared';

function matches(m: AdminMember, q: string) {
  return [m.name, m.email, m.handle ?? ''].some((v) => v.toLowerCase().includes(q));
}

export function MembersPage() {
  const { t } = useTranslation();
  const me = useSession((s) => s.me);
  const members = useMembers();
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().replace(/^@/, '').toLowerCase();
    const list = members.data ?? [];
    return q ? list.filter((m) => matches(m, q)) : list;
  }, [members.data, search]);

  return (
    <>
      <PageHeader title={t('admin.members.title')}>
        <RefreshButton onClick={() => void members.refetch()} busy={members.isFetching} />
      </PageHeader>
      <div className="adm-toolbar">
        <input
          className="input"
          type="search"
          placeholder={t('admin.members.searchPlaceholder')}
          aria-label={t('common.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {members.data && (
          <span className="muted">{t('admin.members.count', { count: members.data.length })}</span>
        )}
      </div>
      {members.isPending ? (
        <Loading />
      ) : members.isError ? (
        <ErrorState error={members.error} onRetry={() => void members.refetch()} />
      ) : (
        <div className="card adm-table-wrap">
          {filtered.length === 0 ? (
            <EmptyState>{search ? t('common.noResults') : t('admin.members.empty')}</EmptyState>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>{t('admin.members.member')}</th>
                  <th>{t('admin.members.handle')}</th>
                  <th>{t('admin.members.role')}</th>
                  <th>{t('admin.members.status')}</th>
                  <th>{t('admin.members.canCreateGroups')}</th>
                  <th style={{ textAlign: 'end' }}>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <MemberRow
                    key={m.userId}
                    member={m}
                    isSelf={m.userId === me?.user.id}
                    callerIsOwner={!!me?.active?.permissions.isOwner}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}
