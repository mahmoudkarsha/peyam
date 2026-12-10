import dayjs from 'dayjs';
import { BuildingIcon, PlusIcon, SearchIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState, ErrorState, Loading, PageHeader, RefreshButton, StatusBadge } from '../admin/shared';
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
        <Button size="sm" onClick={() => setCreating(true)} data-action="create-org">
          <PlusIcon />
          {t('platform.orgs.create')}
        </Button>
      </PageHeader>
      <InputGroup className="max-w-sm">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          placeholder={t('platform.orgs.searchPlaceholder')}
          aria-label={t('common.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </InputGroup>
      {orgs.isPending ? (
        <Loading />
      ) : orgs.isError ? (
        <ErrorState error={orgs.error} onRetry={() => void orgs.refetch()} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          {filtered.length === 0 ? (
            <EmptyState icon={BuildingIcon}>{search ? t('common.noResults') : t('platform.orgs.empty')}</EmptyState>
          ) : (
            <Table data-testid="orgs-table">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="ps-4">{t('platform.orgs.name')}</TableHead>
                  <TableHead>{t('platform.orgs.slug')}</TableHead>
                  <TableHead>{t('platform.orgs.members')}</TableHead>
                  <TableHead>{t('platform.orgs.createdAt')}</TableHead>
                  <TableHead className="pe-4">{t('platform.orgs.status')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((o) => (
                  <TableRow
                    key={o.id}
                    className="cursor-pointer"
                    tabIndex={0}
                    data-testid="org-row"
                    onClick={() => open(o.id)}
                    onKeyDown={(e) => e.key === 'Enter' && open(o.id)}
                  >
                    <TableCell className="ps-4">
                      <div className="flex items-center gap-3">
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-sm font-semibold text-primary">
                          {(o.name.trim()[0] ?? '?').toUpperCase()}
                        </span>
                        <span className="font-medium">{o.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      <span dir="ltr">{o.slug}</span>
                    </TableCell>
                    <TableCell className="tabular-nums">{o.memberCount}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{dayjs(o.createdAt).format('YYYY-MM-DD')}</TableCell>
                    <TableCell className="pe-4">
                      <StatusBadge tone={o.suspended ? 'bad' : 'ok'}>
                        {o.suspended ? t('platform.orgs.suspended') : t('platform.orgs.active')}
                      </StatusBadge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      )}
      {creating && <CreateOrgModal onClose={() => setCreating(false)} onCreated={(org) => open(org.id)} />}
    </>
  );
}
