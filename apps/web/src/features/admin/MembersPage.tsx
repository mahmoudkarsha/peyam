import { SearchIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table';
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
      <PageHeader
        title={t('admin.members.title')}
        description={members.data ? t('admin.members.count', { count: members.data.length }) : undefined}
      >
        <RefreshButton onClick={() => void members.refetch()} busy={members.isFetching} />
      </PageHeader>
      <InputGroup className="max-w-sm">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          placeholder={t('admin.members.searchPlaceholder')}
          aria-label={t('common.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          data-testid="members-search"
        />
      </InputGroup>
      {members.isPending ? (
        <Loading />
      ) : members.isError ? (
        <ErrorState error={members.error} onRetry={() => void members.refetch()} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          {filtered.length === 0 ? (
            <EmptyState>{search ? t('common.noResults') : t('admin.members.empty')}</EmptyState>
          ) : (
            <Table data-testid="members-table">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="ps-4">{t('admin.members.member')}</TableHead>
                  <TableHead>{t('admin.members.handle')}</TableHead>
                  <TableHead>{t('admin.members.role')}</TableHead>
                  <TableHead>{t('admin.members.status')}</TableHead>
                  <TableHead>{t('admin.members.canCreateGroups')}</TableHead>
                  <TableHead className="pe-4 text-end">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((m) => (
                  <MemberRow
                    key={m.userId}
                    member={m}
                    isSelf={m.userId === me?.user.id}
                    callerIsOwner={!!me?.active?.permissions.isOwner}
                  />
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      )}
    </>
  );
}
