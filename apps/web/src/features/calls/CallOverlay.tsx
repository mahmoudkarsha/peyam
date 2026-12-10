import {
  AlertTriangleIcon,
  Maximize2Icon,
  MicIcon,
  MicOffIcon,
  Minimize2Icon,
  MonitorOffIcon,
  MonitorUpIcon,
  PhoneIcon,
  PhoneOffIcon,
  UsersIcon,
  VideoIcon,
  VideoOffIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { UserAvatar } from '@/components/app/user-avatar';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/errors';
import { useNow } from '@/lib/hooks';
import { screenShareSupported, useCall } from '@/stores/calls';
import { useChat } from '@/stores/chat';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { conversationTitle } from '../chat/helpers';
import {
  CallButton,
  CallControls,
  CallShell,
  clock,
  isPickerCancel,
  RecDot,
  RecordingIndicator,
  StreamAudio,
  StreamVideo,
  TrackVideo,
} from './media';

/** Soft glow behind the avatar while ringing. */
function Rings() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <span className="absolute inset-0 rounded-full bg-primary/30 motion-safe:animate-ping" />
    </span>
  );
}

/** Incoming ring, for 1:1 and group calls. Accepting a recorded call is consent to the notice shown here. */
export function IncomingCall() {
  const { t } = useTranslation();
  const c = useCall();
  const caller = useChat((s) => (c.hostId ? s.members[c.hostId] : undefined));
  const conv = useChat((s) => (c.conversationId ? s.conversations[c.conversationId] : undefined));
  const userId = useChat((s) => s.userId);
  const members = useChat((s) => s.members);
  const callerName = caller?.name ?? t('chat.unknownUser');
  const title = c.isGroup && conv ? conversationTitle(conv, userId, members, t) : callerName;
  const state = c.isGroup
    ? t(c.video ? 'call.incomingGroupVideo' : 'call.incomingGroupVoice', { name: callerName })
    : t(c.video ? 'call.incomingVideo' : 'call.incomingVoice');

  return (
    <CallShell role="dialog" aria-label={t('call.title')} data-testid="call-overlay" data-state="incoming">
      <div className="grid flex-1 place-items-center bg-[radial-gradient(ellipse_at_top,oklch(0.35_0.12_283/.6),transparent_70%)] p-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="relative isolate">
            <Rings />
            <UserAvatar
              name={title}
              src={c.isGroup ? undefined : caller?.image}
              seed={c.isGroup ? (c.conversationId ?? '') : (c.hostId ?? '')}
              size={128}
              icon={c.isGroup ? <UsersIcon /> : undefined}
            />
          </div>
          <div className="text-2xl font-semibold">{title}</div>
          <div className="text-white/70">{state}</div>
          {c.recorded && (
            <p className="flex max-w-sm items-start gap-2 rounded-xl bg-red-500/15 px-3 py-2 text-start text-sm text-red-200" role="note" data-testid="call-rec-notice">
              <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
              {t('call.recordedNotice')}
            </p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-center gap-16 p-8">
        <CallButton tone="danger" className="size-16" onClick={c.reject} label={t('call.decline')} data-testid="call-decline">
          <PhoneOffIcon />
        </CallButton>
        <CallButton tone="accept" className="size-16 motion-safe:animate-bounce" onClick={() => void c.accept()} label={t('call.accept')} data-testid="call-accept">
          {c.video ? <VideoIcon /> : <PhoneIcon />}
        </CallButton>
      </div>
    </CallShell>
  );
}

/** "This call is recorded" before joining: no media is published until the user continues. */
export function PreJoinNotice() {
  const { t } = useTranslation();
  const hangup = useCall((s) => s.hangup);
  const confirmJoin = useCall((s) => s.confirmJoin);
  const video = useCall((s) => s.video);
  return (
    <CallShell role="dialog" aria-modal="true" aria-labelledby="prejoin-title" data-testid="call-overlay" data-state="prejoin">
      <div className="grid flex-1 place-items-center p-6">
        <div className="flex max-w-md flex-col items-center gap-4 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-red-500/15">
            <RecDot className="size-5" />
          </span>
          <h2 id="prejoin-title" className="text-2xl font-semibold">
            {t('call.prejoinTitle')}
          </h2>
          <p className="text-white/70">{t('call.recordedNotice')}</p>
          <div className="mt-2 flex gap-3">
            <Button variant="secondary" className="bg-white/12 text-white hover:bg-white/20" onClick={hangup}>
              {t('common.cancel')}
            </Button>
            <Button data-action="prejoin-continue" onClick={() => void confirmJoin()}>
              {video ? <VideoIcon /> : <PhoneIcon />}
              {t('call.prejoinContinue')}
            </Button>
          </div>
        </div>
      </div>
    </CallShell>
  );
}

/** Share Screen control shared by the 1:1 overlay and the group view. */
export function ShareButton({ disabled }: { disabled?: boolean }) {
  const { t } = useTranslation();
  const sharing = useCall((s) => s.sharing);
  const toggleScreen = useCall((s) => s.toggleScreen);
  const allowed = useSession((s) => s.me?.active?.settings.allowScreenShare !== false);
  if (!screenShareSupported || !allowed) return null;
  const label = sharing ? t('call.stopShare') : t('call.shareScreen');
  return (
    <CallButton
      tone={sharing ? 'on' : 'default'}
      data-ctl="screen"
      disabled={disabled}
      onClick={() =>
        void toggleScreen().catch((err) => {
          if (!isPickerCancel(err)) toast(errorMessage(err, t), 'error');
        })
      }
      label={disabled ? t('call.shareUnavailable') : label}
      aria-label={label}
      aria-pressed={sharing}
    >
      {sharing ? <MonitorOffIcon /> : <MonitorUpIcon />}
    </CallButton>
  );
}

/** Banner shown to the sharer: sharing is always clearly marked. */
export function SharingBanner() {
  const { t } = useTranslation();
  const sharing = useCall((s) => s.sharing);
  const toggleScreen = useCall((s) => s.toggleScreen);
  if (!sharing) return null;
  return (
    <div
      className="mx-auto mt-2 flex w-[calc(100%-2rem)] max-w-xl items-center gap-3 rounded-xl bg-primary/20 px-4 py-2 text-sm ring-1 ring-primary/40"
      role="status"
      data-testid="share-banner"
    >
      <MonitorUpIcon className="size-4 shrink-0" />
      <span className="flex-1">{t('call.youAreSharing')}</span>
      <Button size="sm" variant="destructive" className="bg-red-600 text-white hover:bg-red-500" onClick={() => void toggleScreen().catch(() => undefined)}>
        {t('call.stopShare')}
      </Button>
    </div>
  );
}

/** 1:1 call (P2P or SFU): outgoing, connecting and active. */
export function CallOverlay() {
  const { t } = useTranslation();
  const c = useCall();
  const peer = useChat((s) => (c.peerUserId ? s.members[c.peerUserId] : undefined));
  const [compact, setCompact] = useState(false);
  const now = useNow(1000);

  const name = peer?.name ?? t('chat.unknownUser');
  const sfu = c.mode === 'sfu';
  const remoteTile = sfu ? c.tiles.find((x) => !x.isLocal) : undefined;
  const localTile = sfu ? c.tiles.find((x) => x.isLocal) : undefined;
  const peerSharing = Boolean(c.screenSharerId && c.screenSharerId === c.peerUserId);

  // What the big stage shows.
  const remoteTrack = remoteTile ? (remoteTile.screenTrack ?? remoteTile.camTrack) : null;
  const p2pRemoteVideo = !sfu && (c.remoteStream?.getVideoTracks().length ?? 0) > 0 && (peerSharing || c.video);
  const hasRemoteVideo = sfu ? Boolean(remoteTrack) : p2pRemoteVideo;
  // `remote` / `local` / `screen` are marker classes for tests.
  const stageClass = cn('remote absolute inset-0 size-full bg-black object-contain', peerSharing && 'screen');

  const elapsed = c.startedAt && c.status === 'active' ? Math.max(0, Math.floor((now - c.startedAt) / 1000)) : 0;
  const stateText =
    c.status === 'outgoing' ? t('call.ringing') : c.status === 'connecting' ? t('call.connecting') : clock(elapsed);

  const localPreview = sfu ? (localTile?.screenTrack ?? localTile?.camTrack ?? null) : null;
  const localStream = !sfu ? (c.sharing ? c.localScreen : c.video ? c.localStream : null) : null;
  const localClass = cn(
    'local absolute end-4 bottom-4 w-[22%] min-w-28 rounded-xl bg-zinc-900 shadow-lg ring-2 ring-white/25',
    c.sharing ? 'screen' : '-scale-x-100',
    compact && 'end-2 bottom-2 min-w-20',
  );
  // P2P needs the peer's video transceiver (older apps lack it); on the SFU a new share replaces the current one.
  const shareDisabled = c.status !== 'active' || (!sfu && !c.peerCanShare);

  return (
    <CallShell compact={compact} role="dialog" aria-label={t('call.title')} data-mode={c.mode ?? ''} data-testid="call-overlay" data-state={c.status}>
      <div
        className={cn('relative grid min-h-0 flex-1 place-items-center overflow-hidden', compact && 'min-h-52')}
        onDoubleClick={() => setCompact((v) => !v)}
      >
        {hasRemoteVideo ? (
          sfu && remoteTrack ? (
            <TrackVideo track={remoteTrack} className={stageClass} />
          ) : (
            <StreamVideo stream={c.remoteStream} className={stageClass} />
          )
        ) : (
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="relative isolate">
              {c.status === 'outgoing' && <Rings />}
              <UserAvatar name={name} src={peer?.image} seed={c.peerUserId ?? ''} size={compact ? 64 : 128} />
            </div>
            <div className={cn('font-semibold', compact ? 'text-base' : 'text-2xl')}>{name}</div>
            <div className="text-white/60 tabular-nums">{stateText}</div>
          </div>
        )}
        {!sfu && !hasRemoteVideo && <StreamAudio stream={c.remoteStream} />}
        {hasRemoteVideo && (
          <div className="absolute start-4 top-4 rounded-xl bg-black/50 px-3 py-1.5 backdrop-blur">
            <div className="font-semibold">{name}</div>
            <div className="text-xs text-white/70 tabular-nums">{peerSharing ? t('call.userIsSharing', { name }) : stateText}</div>
          </div>
        )}
        <div className="absolute end-4 top-4 z-10">{c.recording && <RecordingIndicator />}</div>
        {localPreview && <TrackVideo track={localPreview} className={localClass} />}
        {localStream && <StreamVideo stream={localStream} className={localClass} muted />}
      </div>
      {!compact && <SharingBanner />}
      <CallControls compact={compact}>
        <CallButton
          tone={c.muted ? 'off' : 'default'}
          data-ctl="mic"
          onClick={() => void c.toggleMic().catch((err) => toast(errorMessage(err, t), 'error'))}
          label={t('call.mute')}
          aria-pressed={c.muted}
        >
          {c.muted ? <MicOffIcon /> : <MicIcon />}
        </CallButton>
        {c.video && (
          <CallButton
            tone={c.cameraOff ? 'off' : 'default'}
            data-ctl="camera"
            onClick={() => void c.toggleCam().catch((err) => toast(errorMessage(err, t), 'error'))}
            label={t('call.camera')}
            aria-pressed={c.cameraOff}
          >
            {c.cameraOff ? <VideoOffIcon /> : <VideoIcon />}
          </CallButton>
        )}
        {!compact && <ShareButton disabled={shareDisabled} />}
        <CallButton onClick={() => setCompact((v) => !v)} label={t('call.minimize')}>
          {compact ? <Maximize2Icon /> : <Minimize2Icon />}
        </CallButton>
        <CallButton tone="danger" onClick={c.hangup} label={t('call.hangup')} data-testid="call-hangup">
          <PhoneOffIcon />
        </CallButton>
      </CallControls>
    </CallShell>
  );
}
