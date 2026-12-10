import { useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { DownloadIcon, EllipsisIcon, EyeIcon, PhoneIcon, PlayIcon, Trash2Icon, VideoIcon, XIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RecordingAccessDto, RecordingDto } from '@messenger/shared';
import { cn } from 'cn';
import { AppDialog, ConfirmDialog } from '@/components/app/dialogs';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/stores/toasts';
import { EmptyState, ErrorState, Loading, RefreshButton, Section, StatusBadge } from '../admin/shared';
import { fileSize, formatDuration } from '../chat/helpers';
import {
  deleteRecording,
  type RecordingFilters,
  recordingKeys,
  recordingPaths,
  type RecordingsScope,
  useRecordingAccess,
  useRecordings,
} from './api';

type Names = Record<string, string>;

/** Radix Select items cannot have an empty value; this stands for "no filter". */
const ALL = '__all';

const nameOf = (names: Names, id: string) => names[id] ?? `${id.slice(0, 6)}…`;

function conversationLabel(r: RecordingDto, names: Names, t: (k: string) => string) {
  if (r.conversationName) return r.conversationName;
  if (r.conversationType === 'direct') return r.participantIds.map((id) => nameOf(names, id)).join(', ');
  return t('chat.untitled');
}

const STATUS_TONE: Record<RecordingDto['status'], 'ok' | 'warn' | 'bad' | 'muted'> = {
  ready: 'ok',
  active: 'warn',
  failed: 'bad',
  expired: 'muted',
};

function Player({ scope, rec, names, onClose }: { scope: RecordingsScope; rec: RecordingDto; names: Names; onClose: () => void }) {
  const { t } = useTranslation();
  const paths = recordingPaths(scope);
  return (
    <AppDialog
      title={conversationLabel(rec, names, t)}
      description={`${dayjs(rec.startedAt).format('YYYY-MM-DD HH:mm')} · ${formatDuration(rec.durationSec, t)}`}
      onClose={onClose}
      size="xl"
    >
      {/* .mp4 also for voice calls (avatar tiles), so a screen share is captured too. */}
      <video
        className="aspect-video w-full rounded-lg bg-black"
        src={paths.playUrl(rec.callId)}
        controls
        autoPlay
        preload="metadata"
        data-testid="recording-player"
      />
      <DialogFooter>
        <Button variant="outline" asChild>
          <a href={paths.downloadUrl(rec.callId)} download>
            <DownloadIcon />
            {t('recordings.download')}
          </a>
        </Button>
      </DialogFooter>
    </AppDialog>
  );
}

function AccessLog({ scope, recordings, names }: { scope: RecordingsScope; recordings: RecordingDto[]; names: Names }) {
  const { t } = useTranslation();
  const access = useRecordingAccess(scope);
  const byCall = useMemo(() => new Map(recordings.map((r) => [r.callId, r])), [recordings]);
  const label = (a: RecordingAccessDto) => {
    const r = byCall.get(a.callId);
    return r ? `${conversationLabel(r, names, t)} · ${dayjs(r.startedAt).format('YYYY-MM-DD HH:mm')}` : `${a.callId.slice(0, 8)}…`;
  };

  return (
    <Section title={t('recordings.accessLog')} description={t('recordings.accessLogHint')} icon={EyeIcon} data-section="access-log" className="overflow-hidden">
      <div className="-mx-5 -my-4">
        <div className="flex justify-end px-5 pt-3">
          <RefreshButton onClick={() => void access.refetch()} busy={access.isFetching} />
        </div>
        {access.isPending ? (
          <Loading />
        ) : access.isError ? (
          <div className="p-5">
            <ErrorState error={access.error} onRetry={() => void access.refetch()} />
          </div>
        ) : access.data.length === 0 ? (
          <EmptyState icon={EyeIcon}>{t('recordings.accessEmpty')}</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="ps-5">{t('recordings.when')}</TableHead>
                <TableHead>{t('recordings.who')}</TableHead>
                <TableHead>{t('recordings.action')}</TableHead>
                <TableHead className="pe-5">{t('recordings.recording')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {access.data.map((a, i) => (
                <TableRow
                  key={`${a.callId}-${a.at}-${i}`}
                  data-actor-kind={a.actorKind}
                  className={cn(a.actorKind === 'platform-admin' && 'bg-amber-500/5')}
                >
                  <TableCell className="whitespace-nowrap ps-5 text-muted-foreground">{dayjs(a.at).format('YYYY-MM-DD HH:mm')}</TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      {a.actorName}
                      <StatusBadge tone={a.actorKind === 'platform-admin' ? 'warn' : 'muted'}>{t(`recordings.actorKind.${a.actorKind}`)}</StatusBadge>
                    </span>
                  </TableCell>
                  <TableCell>{t(`recordings.actions.${a.action}`)}</TableCell>
                  <TableCell className="max-w-72 truncate pe-5">{label(a)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </Section>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | undefined;
  options: [string, string][];
  onChange: (v: string | undefined) => void;
}) {
  const { t } = useTranslation();
  return (
    <Field className="w-auto min-w-44">
      <FieldLabel className="text-xs text-muted-foreground">{label}</FieldLabel>
      <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t('recordings.all')}</SelectItem>
          {options.map(([id, name]) => (
            <SelectItem key={id} value={id}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

/**
 * Recordings list with filters, in-browser player, download, delete and the access log.
 * Used by the owner's /admin/recordings and the platform org page.
 */
export function RecordingsBrowser({
  scope,
  names = {},
  people,
}: {
  scope: RecordingsScope;
  /** userId → display name, when the caller can resolve them. */
  names?: Names;
  /** Options for the participant filter. */
  people?: { id: string; name: string }[];
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [filters, setFilters] = useState<RecordingFilters>({});
  const [playing, setPlaying] = useState<RecordingDto | null>(null);
  const [deleting, setDeleting] = useState<RecordingDto | null>(null);
  const list = useRecordings(scope, filters);
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.items) ?? [], [list.data]);
  const paths = recordingPaths(scope);

  // Conversation filter options from what has been loaded (there is no org-wide conversation list here).
  const conversations = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of items) if (!m.has(r.conversationId)) m.set(r.conversationId, conversationLabel(r, names, t));
    if (filters.conversationId && !m.has(filters.conversationId)) m.set(filters.conversationId, filters.conversationId);
    return [...m];
  }, [items, names, t, filters.conversationId]);

  const set = (p: Partial<RecordingFilters>) => setFilters((f) => ({ ...f, ...p }));
  const filtered = Boolean(filters.from || filters.to || filters.conversationId || filters.userId);

  const remove = async () => {
    if (!deleting) return;
    try {
      await deleteRecording(scope, deleting.callId);
      toast(t('recordings.deleted'), 'success');
      void qc.invalidateQueries({ queryKey: recordingKeys.all(scope) });
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-end gap-3" data-testid="recording-filters">
        <Field className="w-auto">
          <FieldLabel htmlFor="rec-from" className="text-xs text-muted-foreground">
            {t('recordings.from')}
          </FieldLabel>
          <Input id="rec-from" type="date" className="w-40" value={filters.from ?? ''} max={filters.to} onChange={(e) => set({ from: e.target.value || undefined })} />
        </Field>
        <Field className="w-auto">
          <FieldLabel htmlFor="rec-to" className="text-xs text-muted-foreground">
            {t('recordings.to')}
          </FieldLabel>
          <Input id="rec-to" type="date" className="w-40" value={filters.to ?? ''} min={filters.from} onChange={(e) => set({ to: e.target.value || undefined })} />
        </Field>
        <FilterSelect label={t('recordings.conversation')} value={filters.conversationId} options={conversations} onChange={(v) => set({ conversationId: v })} />
        {people && people.length > 0 && (
          <FilterSelect
            label={t('recordings.participant')}
            value={filters.userId}
            options={people.map((p) => [p.id, p.name])}
            onChange={(v) => set({ userId: v })}
          />
        )}
        {filtered && (
          <Button variant="ghost" size="sm" className="mb-0.5" onClick={() => setFilters({})}>
            <XIcon />
            {t('recordings.clearFilters')}
          </Button>
        )}
        <span className="flex-1" />
        <RefreshButton onClick={() => void list.refetch()} busy={list.isFetching} />
      </div>

      {list.isPending ? (
        <Loading />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          {items.length === 0 ? (
            <EmptyState icon={VideoIcon}>{filtered ? t('common.noResults') : t('recordings.empty')}</EmptyState>
          ) : (
            <Table data-table="recordings">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="ps-4">{t('recordings.date')}</TableHead>
                  <TableHead>{t('recordings.conversation')}</TableHead>
                  <TableHead>{t('recordings.participants')}</TableHead>
                  <TableHead>{t('recordings.duration')}</TableHead>
                  <TableHead>{t('recordings.status')}</TableHead>
                  <TableHead className="pe-4 text-end">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((r) => {
                  const ready = r.status === 'ready';
                  const deletable = r.status !== 'active' && r.status !== 'expired';
                  return (
                    <TableRow key={r.callId} data-call={r.callId}>
                      <TableCell className="whitespace-nowrap ps-4 text-muted-foreground">{dayjs(r.startedAt).format('YYYY-MM-DD HH:mm')}</TableCell>
                      <TableCell>
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                            {r.video ? <VideoIcon className="size-3.5" /> : <PhoneIcon className="size-3.5" />}
                          </span>
                          <span className="max-w-60 truncate font-medium">{conversationLabel(r, names, t)}</span>
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap" title={r.participantIds.map((id) => nameOf(names, id)).join(', ')}>
                        {t('call.participants', { count: r.participantIds.length })}
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {formatDuration(r.durationSec, t)}
                        {r.size !== null && <span className="text-muted-foreground"> · {fileSize(r.size)}</span>}
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={STATUS_TONE[r.status]}>{t(`recordings.statuses.${r.status}`)}</StatusBadge>
                      </TableCell>
                      <TableCell className="pe-4">
                        <div className="flex items-center justify-end gap-1">
                          {ready && (
                            <Button variant="ghost" size="icon-sm" data-action="play" onClick={() => setPlaying(r)} aria-label={t('recordings.play')} title={t('recordings.play')}>
                              <PlayIcon />
                            </Button>
                          )}
                          {(ready || deletable) && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon-sm" aria-label={t('common.actions')} data-testid="recording-actions">
                                  <EllipsisIcon />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {ready && (
                                  <DropdownMenuItem asChild>
                                    <a href={paths.downloadUrl(r.callId)} download data-action="download">
                                      <DownloadIcon />
                                      {t('recordings.download')}
                                    </a>
                                  </DropdownMenuItem>
                                )}
                                {ready && deletable && <DropdownMenuSeparator />}
                                {deletable && (
                                  <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(r)} data-action="delete">
                                    <Trash2Icon />
                                    {t('recordings.delete')}
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
          {list.hasNextPage && (
            <div className="flex justify-center border-t p-3">
              <Button variant="outline" size="sm" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
                {list.isFetchingNextPage && <Spinner />}
                {t('recordings.loadMore')}
              </Button>
            </div>
          )}
        </div>
      )}

      <AccessLog scope={scope} recordings={items} names={names} />

      {playing && <Player scope={scope} rec={playing} names={names} onClose={() => setPlaying(null)} />}
      {deleting && (
        <ConfirmDialog
          title={t('recordings.deleteTitle')}
          body={t('recordings.deleteBody')}
          confirmLabel={t('recordings.delete')}
          danger
          onConfirm={remove}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
