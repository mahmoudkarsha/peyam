import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/Icon';
import { Avatar, Confirm, errorMessage } from '@/components/ui';
import { useNow } from '@/lib/hooks';
import { type CallTile, useCall } from '@/stores/calls';
import { useChat } from '@/stores/chat';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { conversationTitle } from '../chat/helpers';
import { ShareButton, SharingBanner } from './CallOverlay';
import { clock, RecordingIndicator, TrackVideo } from './media';

/** Above this many tiles the grid switches to a speaker view. */
const GRID_MAX = 6;

function Tile({ tile, large }: { tile: CallTile; large?: boolean }) {
  const { t } = useTranslation();
  const member = useChat((s) => s.members[tile.userId]);
  const name = tile.isLocal ? t('chat.you') : (member?.name ?? t('chat.unknownUser'));
  return (
    <div
      className={`gc-tile${tile.speaking ? ' speaking' : ''}${large ? ' large' : ''}`}
      data-user={tile.userId}
      data-local={tile.isLocal || undefined}
    >
      {tile.camTrack ? (
        <TrackVideo track={tile.camTrack} className={`gc-video${tile.isLocal ? ' mirror' : ''}`} />
      ) : (
        <Avatar name={member?.name ?? name} src={member?.image} seed={tile.userId} size={large ? 96 : 56} />
      )}
      <div className="gc-tile-label">
        {!tile.micOn && <Icon name="micOff" size={14} aria-label={t('call.micOff')} />}
        {tile.screenTrack && <Icon name="monitor" size={14} aria-label={t('call.sharing')} />}
        <span className="truncate">{name}</span>
      </div>
    </div>
  );
}

function ParticipantRow({ tile, canModerate }: { tile: CallTile; canModerate: boolean }) {
  const { t } = useTranslation();
  const member = useChat((s) => s.members[tile.userId]);
  const mute = useCall((s) => s.muteParticipant);
  const remove = useCall((s) => s.removeParticipant);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const name = member?.name ?? t('chat.unknownUser');
  const run = (p: Promise<void>) => void p.catch((err) => toast(errorMessage(err, t), 'error'));

  return (
    <li className="gc-person" data-user={tile.userId}>
      <Avatar name={name} src={member?.image} seed={tile.userId} size={32} />
      <span className="truncate spacer">
        {name}
        {tile.isLocal && <span className="muted"> ({t('chat.you')})</span>}
      </span>
      <Icon name={tile.micOn ? 'mic' : 'micOff'} size={16} className={tile.micOn ? '' : 'muted'} aria-label={tile.micOn ? t('call.micOn') : t('call.micOff')} />
      {canModerate && !tile.isLocal && (
        <span className="gc-person-actions">
          {tile.micOn && (
            <button className="icon-btn" data-action="mute-audio" onClick={() => run(mute(tile.userId, 'audio'))} aria-label={t('call.mod.mute', { name })} title={t('call.mod.mute', { name })}>
              <Icon name="micOff" size={16} />
            </button>
          )}
          {tile.camTrack && (
            <button className="icon-btn" data-action="mute-video" onClick={() => run(mute(tile.userId, 'video'))} aria-label={t('call.mod.camera', { name })} title={t('call.mod.camera', { name })}>
              <Icon name="videoOff" size={16} />
            </button>
          )}
          {tile.screenTrack && (
            <button className="icon-btn" data-action="stop-screen" onClick={() => run(mute(tile.userId, 'screen'))} aria-label={t('call.mod.stopShare', { name })} title={t('call.mod.stopShare', { name })}>
              <Icon name="monitorOff" size={16} />
            </button>
          )}
          <button className="icon-btn danger" data-action="remove" onClick={() => setConfirmRemove(true)} aria-label={t('call.mod.remove', { name })} title={t('call.mod.remove', { name })}>
            <Icon name="userMinus" size={16} />
          </button>
        </span>
      )}
      {confirmRemove && (
        <Confirm
          title={t('call.mod.removeTitle', { name })}
          body={t('call.mod.removeBody')}
          confirmLabel={t('call.mod.removeConfirm')}
          danger
          onConfirm={() => remove(tile.userId).catch((err) => toast(errorMessage(err, t), 'error'))}
          onClose={() => setConfirmRemove(false)}
        />
      )}
    </li>
  );
}

/** Group call (SFU): grid, speaker view, screen-share stage, participant list and host actions. */
export function GroupCallView() {
  const { t } = useTranslation();
  const c = useCall();
  const conv = useChat((s) => (c.conversationId ? s.conversations[c.conversationId] : undefined));
  const userId = useChat((s) => s.userId);
  const members = useChat((s) => s.members);
  const ensureMembers = useChat((s) => s.ensureMembers);
  const isOrgAdmin = useSession((s) => s.me?.active?.permissions.isOrgAdmin ?? false);
  const allowVideo = useSession((s) => s.me?.active?.settings.allowVideo ?? false);
  const [showPeople, setShowPeople] = useState(false);
  const [compact, setCompact] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const now = useNow(1000);

  const tileIds = c.tiles.map((x) => x.userId).join(',');
  useEffect(() => {
    if (tileIds) void ensureMembers(tileIds.split(',')).catch(() => undefined);
  }, [tileIds, ensureMembers]);

  const title = conv ? conversationTitle(conv, userId, members, t) : t('call.groupCall');
  const canModerate = c.hostId === userId || conv?.myRole === 'admin' || isOrgAdmin;
  const elapsed = c.startedAt && c.status === 'active' ? Math.max(0, Math.floor((now - c.startedAt) / 1000)) : 0;
  const count = c.tiles.length || c.participantIds.length;

  const sharer = c.tiles.find((x) => x.screenTrack);
  const speaker =
    c.tiles.find((x) => x.userId === c.activeSpeakerId && !x.isLocal) ?? c.tiles.find((x) => !x.isLocal) ?? c.tiles[0];
  const layout = sharer ? 'stage' : c.tiles.length > GRID_MAX ? 'speaker' : 'grid';
  const strip = layout === 'speaker' ? c.tiles.filter((x) => x !== speaker) : c.tiles;
  const sharerName = sharer ? (sharer.isLocal ? t('chat.you') : (members[sharer.userId]?.name ?? t('chat.unknownUser'))) : '';
  const run = (p: Promise<void>) => void p.catch((err) => toast(errorMessage(err, t), 'error'));

  return (
    <div className={`call-overlay group-call${compact ? ' compact' : ''}`} role="dialog" aria-label={t('call.groupCall')}>
      <header className="gc-header">
        <div className="gc-title">
          <strong className="truncate">{title}</strong>
          <span className="muted-on-dark">
            {c.status === 'active' ? clock(elapsed) : t('call.connecting')} · {t('call.participants', { count })}
          </span>
        </div>
        {/* Always rendered while recorded, also in compact mode: it cannot be hidden. */}
        {c.recording && <RecordingIndicator />}
      </header>

      {!compact && (
        <div className="gc-body">
          <div className={`gc-main ${layout}`} data-layout={layout}>
            {layout === 'stage' && sharer?.screenTrack && (
              <div className="gc-stage">
                <TrackVideo track={sharer.screenTrack} className="gc-screen" />
                <div className="gc-stage-label">{t('call.userIsSharing', { name: sharerName })}</div>
              </div>
            )}
            {layout === 'speaker' && speaker && (
              <div className="gc-stage">
                <Tile tile={speaker} large />
              </div>
            )}
            <div className={layout === 'grid' ? `gc-grid n${Math.min(c.tiles.length, GRID_MAX)}` : 'gc-strip'}>
              {strip.map((tile) => (
                <Tile key={tile.userId} tile={tile} />
              ))}
            </div>
          </div>
          {showPeople && (
            <aside className="gc-people" aria-label={t('call.participantsTitle')}>
              <div className="row">
                <strong className="spacer">{t('call.participantsTitle')}</strong>
                <button className="icon-btn" onClick={() => setShowPeople(false)} aria-label={t('common.close')}>
                  <Icon name="x" size={18} />
                </button>
              </div>
              <ul>
                {c.tiles.map((tile) => (
                  <ParticipantRow key={tile.userId} tile={tile} canModerate={canModerate} />
                ))}
              </ul>
              {canModerate && (
                <button className="btn danger block" data-action="end-all" onClick={() => setConfirmEnd(true)}>
                  <Icon name="phoneOff" size={18} />
                  {t('call.mod.endAll')}
                </button>
              )}
            </aside>
          )}
        </div>
      )}

      {!compact && <SharingBanner />}
      <div className="call-controls">
        <button
          className={`call-btn${c.muted ? ' off' : ''}`}
          data-ctl="mic"
          onClick={() => run(c.toggleMic())}
          aria-label={t('call.mute')}
          aria-pressed={c.muted}
          title={t('call.mute')}
        >
          <Icon name={c.muted ? 'micOff' : 'mic'} size={22} />
        </button>
        {allowVideo && (
          <button
            className={`call-btn${c.cameraOff ? ' off' : ''}`}
            data-ctl="camera"
            onClick={() => run(c.toggleCam())}
            aria-label={t('call.camera')}
            aria-pressed={c.cameraOff}
            title={t('call.camera')}
          >
            <Icon name={c.cameraOff ? 'videoOff' : 'video'} size={22} />
          </button>
        )}
        {!compact && <ShareButton disabled={c.status !== 'active'} />}
        {!compact && (
          <button
            className={`call-btn${showPeople ? ' on' : ''}`}
            data-ctl="people"
            onClick={() => setShowPeople((v) => !v)}
            aria-label={t('call.participantsTitle')}
            aria-pressed={showPeople}
            title={t('call.participantsTitle')}
          >
            <Icon name="users" size={22} />
          </button>
        )}
        <button className="call-btn" onClick={() => setCompact((v) => !v)} aria-label={t('call.minimize')} title={t('call.minimize')}>
          <Icon name={compact ? 'maximize' : 'minimize'} size={22} />
        </button>
        <button className="call-btn hangup" data-ctl="leave" onClick={c.hangup} aria-label={t('call.leave')} title={t('call.leave')}>
          <Icon name="phoneOff" size={24} />
        </button>
      </div>
      {confirmEnd && (
        <Confirm
          title={t('call.mod.endAllTitle')}
          body={t('call.mod.endAllBody')}
          confirmLabel={t('call.mod.endAll')}
          danger
          onConfirm={() => c.endForAll().catch((err) => toast(errorMessage(err, t), 'error'))}
          onClose={() => setConfirmEnd(false)}
        />
      )}
    </div>
  );
}
