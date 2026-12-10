import {
  Maximize2Icon,
  MicIcon,
  MicOffIcon,
  Minimize2Icon,
  MonitorOffIcon,
  MonitorUpIcon,
  PhoneOffIcon,
  UserMinusIcon,
  UsersIcon,
  VideoIcon,
  VideoOffIcon,
  XIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { ConfirmDialog } from '@/components/app/dialogs';
import { UserAvatar } from '@/components/app/user-avatar';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/errors';
import { useNow } from '@/lib/hooks';
import { type CallTile, useCall } from '@/stores/calls';
import { useChat } from '@/stores/chat';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { conversationTitle } from '../chat/helpers';
import { ShareButton, SharingBanner } from './CallOverlay';
import { CallButton, CallControls, CallShell, clock, RecordingIndicator, TrackVideo } from './media';

/** Above this many tiles the grid switches to a speaker view. */
const GRID_MAX = 6;

const GRID_COLS: Record<number, string> = {
  0: 'grid-cols-1',
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-2',
  4: 'grid-cols-2',
  5: 'grid-cols-2 md:grid-cols-3',
  6: 'grid-cols-2 md:grid-cols-3',
};

function Tile({ tile, large, className }: { tile: CallTile; large?: boolean; className?: string }) {
  const { t } = useTranslation();
  const member = useChat((s) => s.members[tile.userId]);
  const name = tile.isLocal ? t('chat.you') : (member?.name ?? t('chat.unknownUser'));
  return (
    <div
      className={cn(
        'relative grid min-h-0 place-items-center overflow-hidden rounded-2xl bg-white/6 outline-3 -outline-offset-3 outline-transparent transition-[outline-color]',
        tile.speaking && 'outline-emerald-400',
        large && 'absolute inset-0',
        className,
      )}
      data-user={tile.userId}
      data-local={tile.isLocal || undefined}
      data-speaking={tile.speaking || undefined}
      data-testid="call-tile"
    >
      {tile.camTrack ? (
        <TrackVideo track={tile.camTrack} className={cn('absolute inset-0 size-full object-cover', tile.isLocal && '-scale-x-100')} />
      ) : (
        <UserAvatar name={member?.name ?? name} src={member?.image} seed={tile.userId} size={large ? 96 : 56} />
      )}
      <div className="absolute start-2 bottom-2 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-full bg-black/55 px-2 py-0.5 text-xs backdrop-blur">
        {!tile.micOn && <MicOffIcon className="size-3.5 text-red-300" aria-label={t('call.micOff')} />}
        {tile.screenTrack && <MonitorUpIcon className="size-3.5" aria-label={t('call.sharing')} />}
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
  const action = 'size-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white';

  return (
    <li className="flex min-h-10 items-center gap-2.5" data-user={tile.userId} data-testid="call-participant">
      <UserAvatar name={name} src={member?.image} seed={tile.userId} size={32} />
      <span className="min-w-0 flex-1 truncate text-sm">
        {name}
        {tile.isLocal && <span className="text-white/50"> ({t('chat.you')})</span>}
      </span>
      {tile.micOn ? (
        <MicIcon className="size-4 text-white/70" aria-label={t('call.micOn')} />
      ) : (
        <MicOffIcon className="size-4 text-white/40" aria-label={t('call.micOff')} />
      )}
      {canModerate && !tile.isLocal && (
        <span className="flex gap-0.5">
          {tile.micOn && (
            <Button variant="ghost" size="icon" className={action} data-action="mute-audio" onClick={() => run(mute(tile.userId, 'audio'))} aria-label={t('call.mod.mute', { name })} title={t('call.mod.mute', { name })}>
              <MicOffIcon />
            </Button>
          )}
          {tile.camTrack && (
            <Button variant="ghost" size="icon" className={action} data-action="mute-video" onClick={() => run(mute(tile.userId, 'video'))} aria-label={t('call.mod.camera', { name })} title={t('call.mod.camera', { name })}>
              <VideoOffIcon />
            </Button>
          )}
          {tile.screenTrack && (
            <Button variant="ghost" size="icon" className={action} data-action="stop-screen" onClick={() => run(mute(tile.userId, 'screen'))} aria-label={t('call.mod.stopShare', { name })} title={t('call.mod.stopShare', { name })}>
              <MonitorOffIcon />
            </Button>
          )}
          <Button variant="ghost" size="icon" className={cn(action, 'text-red-300 hover:text-red-200')} data-action="remove" onClick={() => setConfirmRemove(true)} aria-label={t('call.mod.remove', { name })} title={t('call.mod.remove', { name })}>
            <UserMinusIcon />
          </Button>
        </span>
      )}
      {confirmRemove && (
        <ConfirmDialog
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
    <CallShell compact={compact} role="dialog" aria-label={t('call.groupCall')} data-testid="group-call">
      <header className="flex shrink-0 items-center gap-3 px-4 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10">
          <UsersIcon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <strong className="truncate">{title}</strong>
          <span className="text-xs text-white/60 tabular-nums">
            {c.status === 'active' ? clock(elapsed) : t('call.connecting')} · {t('call.participants', { count })}
          </span>
        </div>
        {/* Always rendered while recorded, also in compact mode: it cannot be hidden. */}
        {c.recording && <RecordingIndicator />}
      </header>

      {!compact && (
        <div className="relative flex min-h-0 flex-1 gap-3 px-3">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2.5" data-layout={layout}>
            {layout === 'stage' && sharer?.screenTrack && (
              <div className="gc-stage relative grid min-h-0 flex-1 place-items-center overflow-hidden rounded-2xl bg-black" data-testid="gc-stage">
                <TrackVideo track={sharer.screenTrack} className="gc-screen absolute inset-0 size-full object-contain" />
                <div className="absolute start-2.5 top-2.5 rounded-full bg-black/55 px-2.5 py-1 text-xs backdrop-blur">
                  {t('call.userIsSharing', { name: sharerName })}
                </div>
              </div>
            )}
            {layout === 'speaker' && speaker && (
              <div className="gc-stage relative grid min-h-0 flex-1 place-items-center overflow-hidden rounded-2xl bg-black" data-testid="gc-stage">
                <Tile tile={speaker} large />
              </div>
            )}
            {layout === 'grid' ? (
              <div className={cn('grid min-h-0 flex-1 auto-rows-fr gap-2.5', GRID_COLS[Math.min(c.tiles.length, GRID_MAX)])}>
                {strip.map((tile) => (
                  <Tile key={tile.userId} tile={tile} />
                ))}
              </div>
            ) : (
              <div className="flex h-28 shrink-0 gap-2 overflow-x-auto scrollbar-thin">
                {strip.map((tile) => (
                  <Tile key={tile.userId} tile={tile} className="w-42 shrink-0" />
                ))}
              </div>
            )}
          </div>
          {showPeople && (
            <aside
              className="flex w-80 shrink-0 flex-col gap-3 overflow-y-auto rounded-2xl bg-white/6 p-3 max-md:absolute max-md:inset-x-3 max-md:inset-y-0 max-md:z-20 max-md:w-auto max-md:bg-zinc-900"
              aria-label={t('call.participantsTitle')}
              data-testid="call-people"
            >
              <div className="flex items-center">
                <strong className="flex-1 text-sm">{t('call.participantsTitle')}</strong>
                <Button variant="ghost" size="icon-sm" className="rounded-full text-white hover:bg-white/10" onClick={() => setShowPeople(false)} aria-label={t('common.close')}>
                  <XIcon />
                </Button>
              </div>
              <ul className="flex flex-1 flex-col gap-1.5">
                {c.tiles.map((tile) => (
                  <ParticipantRow key={tile.userId} tile={tile} canModerate={canModerate} />
                ))}
              </ul>
              {canModerate && (
                <Button className="w-full bg-red-600 text-white hover:bg-red-500" data-action="end-all" onClick={() => setConfirmEnd(true)}>
                  <PhoneOffIcon />
                  {t('call.mod.endAll')}
                </Button>
              )}
            </aside>
          )}
        </div>
      )}

      {!compact && <SharingBanner />}
      <CallControls compact={compact}>
        <CallButton tone={c.muted ? 'off' : 'default'} data-ctl="mic" onClick={() => run(c.toggleMic())} label={t('call.mute')} aria-pressed={c.muted}>
          {c.muted ? <MicOffIcon /> : <MicIcon />}
        </CallButton>
        {allowVideo && (
          <CallButton tone={c.cameraOff ? 'off' : 'default'} data-ctl="camera" onClick={() => run(c.toggleCam())} label={t('call.camera')} aria-pressed={c.cameraOff}>
            {c.cameraOff ? <VideoOffIcon /> : <VideoIcon />}
          </CallButton>
        )}
        {!compact && <ShareButton disabled={c.status !== 'active'} />}
        {!compact && (
          <CallButton tone={showPeople ? 'on' : 'default'} data-ctl="people" onClick={() => setShowPeople((v) => !v)} label={t('call.participantsTitle')} aria-pressed={showPeople}>
            <UsersIcon />
          </CallButton>
        )}
        <CallButton onClick={() => setCompact((v) => !v)} label={t('call.minimize')}>
          {compact ? <Maximize2Icon /> : <Minimize2Icon />}
        </CallButton>
        <CallButton tone="danger" data-ctl="leave" onClick={c.hangup} label={t('call.leave')} data-testid="call-hangup">
          <PhoneOffIcon />
        </CallButton>
      </CallControls>
      {confirmEnd && (
        <ConfirmDialog
          title={t('call.mod.endAllTitle')}
          body={t('call.mod.endAllBody')}
          confirmLabel={t('call.mod.endAll')}
          danger
          onConfirm={() => c.endForAll().catch((err) => toast(errorMessage(err, t), 'error'))}
          onClose={() => setConfirmEnd(false)}
        />
      )}
    </CallShell>
  );
}
