import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/Icon';
import { Avatar, errorMessage } from '@/components/ui';
import { useNow } from '@/lib/hooks';
import { screenShareSupported, useCall } from '@/stores/calls';
import { useChat } from '@/stores/chat';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { conversationTitle } from '../chat/helpers';
import { clock, isPickerCancel, RecordingIndicator, StreamAudio, StreamVideo, TrackVideo } from './media';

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
    <div className="call-overlay" role="dialog" aria-label={t('call.title')}>
      <div className="call-stage">
        <div className="call-peer">
          <Avatar name={title} src={c.isGroup ? undefined : caller?.image} seed={c.isGroup ? (c.conversationId ?? '') : (c.hostId ?? '')} size={120} icon={c.isGroup ? <Icon name="users" size={48} /> : undefined} />
          <div className="name">{title}</div>
          <div className="state">{state}</div>
          {c.recorded && (
            <p className="call-rec-notice" role="note">
              <Icon name="alert" size={16} />
              {t('call.recordedNotice')}
            </p>
          )}
        </div>
      </div>
      <div className="call-controls">
        <button className="call-btn hangup" onClick={c.reject} aria-label={t('call.decline')} title={t('call.decline')}>
          <Icon name="phoneOff" size={24} />
        </button>
        <button className="call-btn accept" onClick={() => void c.accept()} aria-label={t('call.accept')} title={t('call.accept')}>
          <Icon name={c.video ? 'video' : 'phone'} size={24} />
        </button>
      </div>
    </div>
  );
}

/** "This call is recorded" before joining: no media is published until the user continues. */
export function PreJoinNotice() {
  const { t } = useTranslation();
  const hangup = useCall((s) => s.hangup);
  const confirmJoin = useCall((s) => s.confirmJoin);
  const video = useCall((s) => s.video);
  return (
    <div className="call-overlay" role="dialog" aria-modal="true" aria-labelledby="prejoin-title">
      <div className="call-stage">
        <div className="call-peer prejoin">
          <span className="rec-dot big" aria-hidden />
          <h2 id="prejoin-title" className="name">{t('call.prejoinTitle')}</h2>
          <p className="state">{t('call.recordedNotice')}</p>
          <div className="row" style={{ justifyContent: 'center', gap: 12 }}>
            <button className="btn secondary" onClick={hangup}>
              {t('common.cancel')}
            </button>
            <button className="btn" data-action="prejoin-continue" onClick={() => void confirmJoin()}>
              <Icon name={video ? 'video' : 'phone'} size={18} />
              {t('call.prejoinContinue')}
            </button>
          </div>
        </div>
      </div>
    </div>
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
    <button
      className={`call-btn${sharing ? ' on' : ''}`}
      data-ctl="screen"
      disabled={disabled}
      onClick={() =>
        void toggleScreen().catch((err) => {
          if (!isPickerCancel(err)) toast(errorMessage(err, t), 'error');
        })
      }
      aria-label={label}
      aria-pressed={sharing}
      title={disabled ? t('call.shareUnavailable') : label}
    >
      <Icon name={sharing ? 'monitorOff' : 'monitor'} size={22} />
    </button>
  );
}

/** Banner shown to the sharer: sharing is always clearly marked. */
export function SharingBanner() {
  const { t } = useTranslation();
  const sharing = useCall((s) => s.sharing);
  const toggleScreen = useCall((s) => s.toggleScreen);
  if (!sharing) return null;
  return (
    <div className="share-banner" role="status">
      <Icon name="monitor" size={16} />
      <span className="spacer">{t('call.youAreSharing')}</span>
      <button className="btn sm danger" onClick={() => void toggleScreen().catch(() => undefined)}>
        {t('call.stopShare')}
      </button>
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
  const stageClass = `remote${peerSharing ? ' screen' : ''}`;

  const elapsed = c.startedAt && c.status === 'active' ? Math.max(0, Math.floor((now - c.startedAt) / 1000)) : 0;
  const stateText =
    c.status === 'outgoing' ? t('call.ringing') : c.status === 'connecting' ? t('call.connecting') : clock(elapsed);

  const localPreview = sfu ? (localTile?.screenTrack ?? localTile?.camTrack ?? null) : null;
  const localStream = !sfu ? (c.sharing ? c.localScreen : c.video ? c.localStream : null) : null;
  // P2P needs the peer's video transceiver (older apps lack it); on the SFU a new share replaces the current one.
  const shareDisabled = c.status !== 'active' || (!sfu && !c.peerCanShare);

  return (
    <div className={`call-overlay${compact ? ' compact' : ''}`} role="dialog" aria-label={t('call.title')} data-mode={c.mode ?? ''}>
      <div className="call-stage" onDoubleClick={() => setCompact((v) => !v)}>
        {hasRemoteVideo ? (
          sfu && remoteTrack ? (
            <TrackVideo track={remoteTrack} className={stageClass} />
          ) : (
            <StreamVideo stream={c.remoteStream} className={stageClass} />
          )
        ) : (
          <div className="call-peer">
            <Avatar name={name} src={peer?.image} seed={c.peerUserId ?? ''} size={compact ? 64 : 120} />
            <div className="name">{name}</div>
            <div className="state">{stateText}</div>
          </div>
        )}
        {!sfu && !hasRemoteVideo && <StreamAudio stream={c.remoteStream} />}
        {hasRemoteVideo && (
          <div className="call-stage-label">
            <div style={{ fontWeight: 600 }}>{name}</div>
            <div className="muted-on-dark">{peerSharing ? t('call.userIsSharing', { name }) : stateText}</div>
          </div>
        )}
        <div className="call-badges">{c.recording && <RecordingIndicator />}</div>
        {localPreview && <TrackVideo track={localPreview} className={`local${c.sharing ? ' screen' : ''}`} />}
        {localStream && <StreamVideo stream={localStream} className={`local${c.sharing ? ' screen' : ''}`} muted />}
      </div>
      {!compact && <SharingBanner />}
      <div className="call-controls">
        <button
          className={`call-btn${c.muted ? ' off' : ''}`}
          data-ctl="mic"
          onClick={() => void c.toggleMic().catch((err) => toast(errorMessage(err, t), 'error'))}
          aria-label={t('call.mute')}
          aria-pressed={c.muted}
          title={t('call.mute')}
        >
          <Icon name={c.muted ? 'micOff' : 'mic'} size={22} />
        </button>
        {c.video && (
          <button
            className={`call-btn${c.cameraOff ? ' off' : ''}`}
            data-ctl="camera"
            onClick={() => void c.toggleCam().catch((err) => toast(errorMessage(err, t), 'error'))}
            aria-label={t('call.camera')}
            aria-pressed={c.cameraOff}
            title={t('call.camera')}
          >
            <Icon name={c.cameraOff ? 'videoOff' : 'video'} size={22} />
          </button>
        )}
        {!compact && <ShareButton disabled={shareDisabled} />}
        <button className="call-btn" onClick={() => setCompact((v) => !v)} aria-label={t('call.minimize')} title={t('call.minimize')}>
          <Icon name={compact ? 'maximize' : 'minimize'} size={22} />
        </button>
        <button className="call-btn hangup" onClick={c.hangup} aria-label={t('call.hangup')} title={t('call.hangup')}>
          <Icon name="phoneOff" size={24} />
        </button>
      </div>
    </div>
  );
}
