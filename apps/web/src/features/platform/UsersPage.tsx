import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/Icon';
import { Spinner } from '@/components/ui';
import { authClient, unwrap } from '@/lib/auth';
import { useSession } from '@/stores/session';
import { EmptyState, ErrorState, Loading, PageHeader, RefreshButton } from '../admin/shared';
import { platformKeys } from './api';
import { type PlatformUser, UserRow } from './UserRow';

const PAGE_SIZE = 20;
type SearchField = 'email' | 'name';

export function UsersPage() {
  const { t } = useTranslation();
  const myId = useSession((s) => s.me?.user.id);
  const [draft, setDraft] = useState('');
  const [field, setField] = useState<SearchField>('email');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);

  const users = useQuery({
    queryKey: platformKeys.users(page, search, field),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const res = await unwrap(
        authClient.admin.listUsers({
          query: {
            limit: PAGE_SIZE,
            offset: page * PAGE_SIZE,
            sortBy: 'createdAt',
            sortDirection: 'desc',
            ...(search ? { searchValue: search, searchField: field, searchOperator: 'contains' as const } : {}),
          },
        }),
      );
      return { users: (res?.users ?? []) as PlatformUser[], total: res && 'total' in res ? Number(res.total) : 0 };
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setSearch(draft.trim());
    setPage(0);
  };

  const total = users.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader title={t('platform.users.title')}>
        {users.isFetching && !users.isPending && <Spinner size={18} />}
        <RefreshButton onClick={() => void users.refetch()} busy={users.isFetching} />
      </PageHeader>
      <form className="adm-toolbar" onSubmit={submit}>
        <input
          className="input"
          type="search"
          placeholder={t('platform.users.searchPlaceholder')}
          aria-label={t('common.search')}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (!e.target.value && search) {
              setSearch('');
              setPage(0);
            }
          }}
        />
        <select
          className="select"
          style={{ flex: '0 1 130px' }}
          aria-label={t('platform.users.searchBy')}
          value={field}
          onChange={(e) => setField(e.target.value as SearchField)}
        >
          <option value="email">{t('auth.email')}</option>
          <option value="name">{t('platform.users.name')}</option>
        </select>
        <button type="submit" className="btn secondary">
          <Icon name="search" size={16} />
          {t('common.search')}
        </button>
      </form>
      {users.isPending ? (
        <Loading />
      ) : users.isError ? (
        <ErrorState error={users.error} onRetry={() => void users.refetch()} />
      ) : (
        <div className="card adm-table-wrap">
          {users.data.users.length === 0 ? (
            <EmptyState>{search ? t('common.noResults') : t('platform.users.empty')}</EmptyState>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>{t('platform.users.user')}</th>
                  <th>{t('platform.users.status')}</th>
                  <th>{t('platform.users.joined')}</th>
                  <th style={{ textAlign: 'end' }}>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {users.data.users.map((u) => (
                  <UserRow key={u.id} user={u} isSelf={u.id === myId} />
                ))}
              </tbody>
            </table>
          )}
          {total > 0 && (
            <div className="adm-pager" style={{ padding: 12 }}>
              <span className="muted">
                {t('platform.users.range', {
                  from: page * PAGE_SIZE + 1,
                  to: Math.min(total, (page + 1) * PAGE_SIZE),
                  total,
                })}
              </span>
              <button className="btn secondary sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                {t('platform.users.prev')}
              </button>
              <button
                className="btn secondary sm"
                disabled={page + 1 >= pages}
                onClick={() => setPage((p) => p + 1)}
              >
                {t('platform.users.next')}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
