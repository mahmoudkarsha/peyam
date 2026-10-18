import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/Icon';
import { Avatar } from '@/components/ui';
import { useNow } from '@/lib/hooks';
import { useCall } from '@/stores/calls';
import { useChat } from '@/stores/chat';
import { toast } from '@/stores/toasts';

function Video({ stream, className, muted }: { stream: MediaStream | null; className: string; muted?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} className={className} autoPlay playsInline muted={muted} />;
}

function Audio({ stream }: { stream: MediaStream | null }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  return <audio ref={ref} autoPlay />;
}

export function CallOverlay() {
  const { t } = useTranslation();
  const c = useCall();
  const peer = useChat((s) => (c.peerUserId ? s.members[c.peerUserId] : undefined));
  const [compact, setCompact] = useState(false);
  const now = useNow(1000);

  // Surface why a call ended.
  useEffect(() => {
    if (!c.lastEnded || Date.now() - c.lastEnded.at > 3000) return;
    const r = c.lastEnded.reason;
    if (r === 'ended') return;
    toast(r === 'error' ? (c.lastEnded.message ?? t('call.failed')) : t(`call.ended.${r}`), r === 'error' ? 'error' : 'info');
  }, [c.lastEnded, t]);

  if (c.status === 'idle') return null;
  const name = peer?.name ?? t('chat.unknownUser');
  const hasRemoteVideo = c.video && (c.remoteStream?.getVideoTracks().length ?? 0) > 0;
  const elapsed = c.startedAt && c.status === 'active' ? Math.max(0, Math.floor((now - c.startedAt) / 1000)) : 0;
  const stateText =
    c.status === 'incoming'
      ? c.video ? t('call.incomingVideo') : t('call.incomingVoice')
      : c.status === 'outgoing'
        ? t('call.ringing')
        : c.status === 'connecting'
          ? t('call.connecting')
          : `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;

  return (
    <div className={`call-overlay${compact ? ' compact' : ''}`} role="dialog" aria-label={t('call.title')}>
      <div className="call-stage" onDoubleClick={() => setCompact((v) => !v)}>
        {hasRemoteVideo ? (
          <Video stream={c.remoteStream} className="remote" />
        ) : (
          <div className="call-peer">
            <Avatar name={name} src={peer?.image} seed={c.peerUserId ?? ''} size={compact ? 64 : 120} />
            <div className="name">{name}</div>
            <div className="state">{stateText}</div>
          </div>
        )}
        {!hasRemoteVideo && <Audio stream={c.remoteStream} />}
        {hasRemoteVideo && (
          <div style={{ position: 'absolute', top: 16, insetInlineStart: 16 }}>
            <div style={{ fontWeight: 600 }}>{name}</div>
            <div style={{ color: 'var(--ink-400)' }}>{stateText}</div>
          </div>
        )}
        {c.video && c.localStream && <Video stream={c.localStream} className="local" muted />}
      </div>
      <div className="call-controls">
        {c.status === 'incoming' ? (
          <>
            <button className="call-btn hangup" onClick={c.reject} aria-label={t('call.decline')}>
              <Icon name="phoneOff" size={24} />
            </button>
            <button className="call-btn accept" onClick={() => void c.accept()} aria-label={t('call.accept')}>
              <Icon name={c.video ? 'video' : 'phone'} size={24} />
            </button>
          </>
        ) : (
          <>
            <button className={`call-btn${c.muted ? ' off' : ''}`} onClick={c.toggleMute} aria-label={t('call.mute')}>
              <Icon name={c.muted ? 'micOff' : 'mic'} size={22} />
            </button>
            {c.video && (
              <button className={`call-btn${c.cameraOff ? ' off' : ''}`} onClick={c.toggleCamera} aria-label={t('call.camera')}>
                <Icon name={c.cameraOff ? 'videoOff' : 'video'} size={22} />
              </button>
            )}
            <button className="call-btn" onClick={() => setCompact((v) => !v)} aria-label={t('call.minimize')}>
              <Icon name={compact ? 'plus' : 'download'} size={22} />
            </button>
            <button className="call-btn hangup" onClick={c.hangup} aria-label={t('call.hangup')}>
              <Icon name="phoneOff" size={24} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
