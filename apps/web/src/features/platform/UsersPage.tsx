import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeftIcon, ChevronRightIcon, SearchIcon, UsersIcon } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table';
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
        {users.isFetching && !users.isPending && <Spinner className="text-muted-foreground" />}
        <RefreshButton onClick={() => void users.refetch()} busy={users.isFetching} />
      </PageHeader>
      <form className="flex flex-wrap items-center gap-2" onSubmit={submit} data-testid="users-search">
        <InputGroup className="max-w-sm flex-1">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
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
        </InputGroup>
        <Select value={field} onValueChange={(v) => setField(v as SearchField)}>
          <SelectTrigger className="w-32" aria-label={t('platform.users.searchBy')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="email">{t('auth.email')}</SelectItem>
            <SelectItem value="name">{t('platform.users.name')}</SelectItem>
          </SelectContent>
        </Select>
        <Button type="submit" variant="secondary">
          {t('common.search')}
        </Button>
      </form>
      {users.isPending ? (
        <Loading />
      ) : users.isError ? (
        <ErrorState error={users.error} onRetry={() => void users.refetch()} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          {users.data.users.length === 0 ? (
            <EmptyState icon={UsersIcon}>{search ? t('common.noResults') : t('platform.users.empty')}</EmptyState>
          ) : (
            <Table data-testid="users-table">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="ps-4">{t('platform.users.user')}</TableHead>
                  <TableHead>{t('platform.users.status')}</TableHead>
                  <TableHead>{t('platform.users.joined')}</TableHead>
                  <TableHead className="pe-4 text-end">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.data.users.map((u) => (
                  <UserRow key={u.id} user={u} isSelf={u.id === myId} />
                ))}
              </TableBody>
            </Table>
          )}
          {total > 0 && (
            <div className="flex items-center justify-end gap-2 border-t px-4 py-3 text-sm" data-testid="pager">
              <span className="me-auto text-muted-foreground">
                {t('platform.users.range', {
                  from: page * PAGE_SIZE + 1,
                  to: Math.min(total, (page + 1) * PAGE_SIZE),
                  total,
                })}
              </span>
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeftIcon className="rtl:-scale-x-100" />
                {t('platform.users.prev')}
              </Button>
              <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>
                {t('platform.users.next')}
                <ChevronRightIcon className="rtl:-scale-x-100" />
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
