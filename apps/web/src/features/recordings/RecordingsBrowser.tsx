import { useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RecordingAccessDto, RecordingDto } from '@messenger/shared';
import { Icon } from '@/components/Icon';
import { Confirm, errorMessage, Modal } from '@/components/ui';
import { toast } from '@/stores/toasts';
import { EmptyState, ErrorState, Loading, RefreshButton } from '../admin/shared';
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

const nameOf = (names: Names, id: string) => names[id] ?? `${id.slice(0, 6)}…`;

function conversationLabel(r: RecordingDto, names: Names, t: (k: string) => string) {
  if (r.conversationName) return r.conversationName;
  if (r.conversationType === 'direct') return r.participantIds.map((id) => nameOf(names, id)).join(', ');
  return t('chat.untitled');
}

const STATUS_PILL: Record<RecordingDto['status'], string> = {
  ready: 'pill ok',
  active: 'pill info',
  failed: 'pill bad',
  expired: 'pill outline',
};

function Player({ scope, rec, names, onClose }: { scope: RecordingsScope; rec: RecordingDto; names: Names; onClose: () => void }) {
  const { t } = useTranslation();
  const paths = recordingPaths(scope);
  return (
    <Modal title={conversationLabel(rec, names, t)} onClose={onClose} wide>
      <p className="muted" style={{ marginTop: 0 }}>
        {dayjs(rec.startedAt).format('YYYY-MM-DD HH:mm')} · {formatDuration(rec.durationSec, t)}
      </p>
      {/* .mp4 also for voice calls (avatar tiles), so a screen share is captured too. */}
      <video className="rec-player" src={paths.playUrl(rec.callId)} controls autoPlay preload="metadata" />
      <div className="modal-actions">
        <a className="btn secondary" href={paths.downloadUrl(rec.callId)} download>
          <Icon name="download" size={18} />
          {t('recordings.download')}
        </a>
      </div>
    </Modal>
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
    <section className="card adm-section" data-section="access-log">
      <div className="row">
        <h2 className="spacer">{t('recordings.accessLog')}</h2>
        <RefreshButton onClick={() => void access.refetch()} busy={access.isFetching} />
      </div>
      <p className="hint">{t('recordings.accessLogHint')}</p>
      {access.isPending ? (
        <Loading />
      ) : access.isError ? (
        <ErrorState error={access.error} onRetry={() => void access.refetch()} />
      ) : access.data.length === 0 ? (
        <EmptyState>{t('recordings.accessEmpty')}</EmptyState>
      ) : (
        <div className="adm-table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{t('recordings.when')}</th>
                <th>{t('recordings.who')}</th>
                <th>{t('recordings.action')}</th>
                <th>{t('recordings.recording')}</th>
              </tr>
            </thead>
            <tbody>
              {access.data.map((a, i) => (
                <tr key={`${a.callId}-${a.at}-${i}`} className={a.actorKind === 'platform-admin' ? 'rec-access-platform' : undefined}>
                  <td className="adm-nowrap">{dayjs(a.at).format('YYYY-MM-DD HH:mm')}</td>
                  <td>
                    <span className="row" style={{ gap: 8 }}>
                      {a.actorName}
                      <span className={a.actorKind === 'platform-admin' ? 'pill warn' : 'pill outline'}>
                        {t(`recordings.actorKind.${a.actorKind}`)}
                      </span>
                    </span>
                  </td>
                  <td>{t(`recordings.actions.${a.action}`)}</td>
                  <td className="truncate">{label(a)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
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
      <div className="adm-toolbar rec-filters">
        <label className="rec-filter">
          <span className="hint">{t('recordings.from')}</span>
          <input className="input" type="date" value={filters.from ?? ''} max={filters.to} onChange={(e) => set({ from: e.target.value || undefined })} />
        </label>
        <label className="rec-filter">
          <span className="hint">{t('recordings.to')}</span>
          <input className="input" type="date" value={filters.to ?? ''} min={filters.from} onChange={(e) => set({ to: e.target.value || undefined })} />
        </label>
        <label className="rec-filter">
          <span className="hint">{t('recordings.conversation')}</span>
          <select className="select" value={filters.conversationId ?? ''} onChange={(e) => set({ conversationId: e.target.value || undefined })}>
            <option value="">{t('recordings.all')}</option>
            {conversations.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {people && people.length > 0 && (
          <label className="rec-filter">
            <span className="hint">{t('recordings.participant')}</span>
            <select className="select" value={filters.userId ?? ''} onChange={(e) => set({ userId: e.target.value || undefined })}>
              <option value="">{t('recordings.all')}</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {filtered && (
          <button className="btn ghost sm" onClick={() => setFilters({})}>
            {t('recordings.clearFilters')}
          </button>
        )}
        <span className="spacer" />
        <RefreshButton onClick={() => void list.refetch()} busy={list.isFetching} />
      </div>

      {list.isPending ? (
        <Loading />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : (
        <div className="card adm-table-wrap">
          {items.length === 0 ? (
            <EmptyState>{filtered ? t('common.noResults') : t('recordings.empty')}</EmptyState>
          ) : (
            <table className="table" data-table="recordings">
              <thead>
                <tr>
                  <th>{t('recordings.date')}</th>
                  <th>{t('recordings.conversation')}</th>
                  <th>{t('recordings.participants')}</th>
                  <th>{t('recordings.duration')}</th>
                  <th>{t('recordings.status')}</th>
                  <th style={{ textAlign: 'end' }}>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.callId} data-call={r.callId}>
                    <td className="adm-nowrap">{dayjs(r.startedAt).format('YYYY-MM-DD HH:mm')}</td>
                    <td>
                      <span className="row" style={{ gap: 6 }}>
                        <Icon name={r.video ? 'video' : 'phone'} size={16} className="muted" />
                        <span className="truncate">{conversationLabel(r, names, t)}</span>
                      </span>
                    </td>
                    <td className="truncate" title={r.participantIds.map((id) => nameOf(names, id)).join(', ')}>
                      {t('call.participants', { count: r.participantIds.length })}
                    </td>
                    <td className="adm-nowrap">
                      {formatDuration(r.durationSec, t)}
                      {r.size !== null && <span className="muted"> · {fileSize(r.size)}</span>}
                    </td>
                    <td>
                      <span className={STATUS_PILL[r.status]}>{t(`recordings.statuses.${r.status}`)}</span>
                    </td>
                    <td>
                      <div className="adm-actions">
                        {r.status === 'ready' && (
                          <>
                            <button className="icon-btn" data-action="play" onClick={() => setPlaying(r)} aria-label={t('recordings.play')} title={t('recordings.play')}>
                              <Icon name="play" size={18} />
                            </button>
                            <a className="icon-btn" href={paths.downloadUrl(r.callId)} download aria-label={t('recordings.download')} title={t('recordings.download')}>
                              <Icon name="download" size={18} />
                            </a>
                          </>
                        )}
                        {r.status !== 'active' && r.status !== 'expired' && (
                          <button className="icon-btn" data-action="delete" onClick={() => setDeleting(r)} aria-label={t('recordings.delete')} title={t('recordings.delete')}>
                            <Icon name="trash" size={18} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {list.hasNextPage && (
            <div className="adm-pager">
              <button className="btn secondary sm" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
                {t('recordings.loadMore')}
              </button>
            </div>
          )}
        </div>
      )}

      <AccessLog scope={scope} recordings={items} names={names} />

      {playing && <Player scope={scope} rec={playing} names={names} onClose={() => setPlaying(null)} />}
      {deleting && (
        <Confirm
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
