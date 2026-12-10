import {
  ChevronLeftIcon,
  ChevronUpIcon,
  LockIcon,
  MicIcon,
  PauseIcon,
  SendHorizontalIcon,
  SquareIcon,
  Trash2Icon,
} from 'lucide-react';
import { type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { useDir } from '@/components/app/providers';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from '@/stores/toasts';
import { formatClock } from './audio';
import { clipFile, LIVE_BARS, useVoiceRecorder, voiceSupported, type VoiceClip } from './useVoiceRecorder';
import { VoicePlayer } from './VoicePlayer';

const LOCK_DISTANCE = 70;
const CANCEL_DISTANCE = 110;
const TAP_MS = 300;
/** Shorter holds are treated as accidental and dropped. */
const MIN_CLIP_MS = 600;

interface Hold {
  pointerId: number;
  x: number;
  y: number;
  at: number;
  rtl: boolean;
}

const buzz = (ms: number) => navigator.vibrate?.(ms);

/**
 * Voice notes in the composer.
 * - Hold the mic to record; release to send. Slide toward the start edge to cancel, swipe up to lock.
 * - Tap (or Enter/Space) records hands-free: pause/resume, stop to review, then send or delete.
 * While idle it renders `children(mic)`: the normal input row with the mic button placed in it.
 */
export function VoiceComposer({
  disabled,
  onSend,
  children,
}: {
  disabled?: boolean;
  onSend: (file: File, clip: VoiceClip) => void;
  children: (mic: ReactNode) => ReactNode;
}) {
  const { t } = useTranslation();
  const dirSign = useDir() === 'rtl' ? -1 : 1;
  const rec = useVoiceRecorder();
  const [locked, setLocked] = useState(false);
  const [drag, setDrag] = useState({ dx: 0, dy: 0 });
  const hold = useRef<Hold | null>(null);
  const listeners = useRef<(() => void) | null>(null);

  const detach = () => {
    listeners.current?.();
    listeners.current = null;
    hold.current = null;
    setDrag({ dx: 0, dy: 0 });
  };
  useEffect(() => () => listeners.current?.(), []);

  const send = async () => {
    const clip = await rec.stop('send');
    if (!clip) return;
    if (clip.durationMs < MIN_CLIP_MS) {
      toast(t('voice.holdHint'));
      return;
    }
    onSend(clipFile(clip), clip);
  };

  const cancel = () => {
    detach();
    setLocked(false);
    buzz(20);
    void rec.stop('cancel');
  };

  const startHandsFree = async () => {
    setLocked(true);
    if (!(await rec.start())) {
      setLocked(false);
      toast(t('errors.MIC_DENIED'), 'error');
    }
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled || e.button !== 0 || hold.current) return;
    e.preventDefault();
    const h: Hold = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      at: performance.now(),
      rtl: getComputedStyle(e.currentTarget).direction === 'rtl',
    };
    hold.current = h;
    setLocked(false);
    buzz(10);
    // Outcome of this press, applied once the microphone is actually recording.
    const press = { started: false, outcome: null as null | 'cancel' | 'handsFree' | 'send' };

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== h.pointerId) return;
      // dx < 0 means toward the start edge (left in LTR, right in RTL).
      const dx = Math.min(0, (ev.clientX - h.x) * (h.rtl ? -1 : 1));
      const dy = Math.min(0, ev.clientY - h.y);
      if (dy < -LOCK_DISTANCE) {
        detach();
        setLocked(true);
        buzz(15);
        return;
      }
      if (dx < -CANCEL_DISTANCE) {
        press.outcome = 'cancel';
        cancel();
        return;
      }
      setDrag({ dx, dy });
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== h.pointerId) return;
      const quick = performance.now() - h.at < TAP_MS;
      const still = Math.abs(ev.clientX - h.x) < 10 && Math.abs(ev.clientY - h.y) < 10;
      detach();
      if (ev.type === 'pointercancel') {
        press.outcome = 'cancel';
        void rec.stop('cancel');
      } else if ((quick && still) || !press.started) {
        // A tap records hands-free; so does a release while the permission prompt was open.
        press.outcome = 'handsFree';
        setLocked(true);
      } else {
        press.outcome = 'send';
        void send();
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    listeners.current = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };

    void rec.start().then((ok) => {
      press.started = ok;
      if (!ok) {
        detach();
        setLocked(false);
        toast(t('errors.MIC_DENIED'), 'error');
      } else if (press.outcome === 'cancel') {
        void rec.stop('cancel');
      }
    });
  };

  if (!voiceSupported()) return <>{children(null)}</>;

  const mic = (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          size="icon-lg"
          variant="ghost"
          className="touch-none rounded-full select-none"
          data-testid="voice-record"
          aria-label={t('chat.recordVoice')}
          disabled={disabled}
          onPointerDown={onPointerDown}
          onContextMenu={(e) => e.preventDefault()}
          onClick={(e) => {
            // Keyboard activation (pointer presses are handled above).
            if (e.detail === 0) void startHandsFree();
          }}
        >
          <MicIcon className="size-5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{t('voice.holdHint')}</TooltipContent>
    </Tooltip>
  );

  if (rec.phase === 'idle') return <>{children(mic)}</>;

  const time = formatClock(rec.elapsedMs / 1000);
  const recording = rec.phase === 'recording' || rec.phase === 'starting';

  // Review before sending.
  if (rec.phase === 'preview' && rec.clip) {
    const clip = rec.clip;
    return (
      <div className="flex items-center gap-2 p-1.5" data-testid="voice-preview">
        <Button type="button" size="icon-lg" variant="ghost" className="rounded-full text-destructive" onClick={() => { setLocked(false); rec.reset(); }} aria-label={t('voice.discard')}>
          <Trash2Icon className="size-5" />
        </Button>
        <div className="min-w-0 flex-1 rounded-full bg-muted px-2 py-1">
          <VoicePlayer
            id={`preview:${clip.url}`}
            source={{ blobUrl: clip.url, peaks: clip.peaks, durationSec: clip.durationMs / 1000 }}
            tone="in"
            className="w-full"
          />
        </div>
        <Button
          type="button"
          size="icon-lg"
          className="size-11 rounded-full"
          onClick={() => {
            onSend(clipFile(clip), clip);
            setLocked(false);
            rec.reset();
          }}
          aria-label={t('chat.send')}
          data-testid="voice-send"
        >
          <SendHorizontalIcon className="size-5 rtl:-scale-x-100" />
        </Button>
      </div>
    );
  }

  const live = (
    <div className="flex min-w-0 flex-1 items-center gap-2.5">
      <span className="relative flex size-2.5 shrink-0" aria-hidden>
        {recording && <span className="absolute inline-flex size-full animate-ping rounded-full bg-destructive opacity-60" />}
        <span className={cn('relative inline-flex size-2.5 rounded-full', recording ? 'bg-destructive' : 'bg-muted-foreground')} />
      </span>
      <span className="w-12 shrink-0 text-sm font-medium tabular-nums" data-testid="voice-timer" role="timer">
        {time}
      </span>
      <LiveBars levels={rec.levels} active={recording} />
    </div>
  );

  // Hands-free (tapped or locked).
  if (locked) {
    return (
      <div className="flex items-center gap-1.5 p-1.5" data-testid="voice-recording">
        <Button type="button" size="icon-lg" variant="ghost" className="rounded-full text-destructive" onClick={cancel} aria-label={t('voice.discard')}>
          <Trash2Icon className="size-5" />
        </Button>
        <div className="flex min-w-0 flex-1 items-center rounded-full bg-muted px-3 py-2">{live}</div>
        {rec.phase === 'paused' ? (
          <Button type="button" size="icon-lg" variant="ghost" className="rounded-full text-destructive" onClick={rec.resume} aria-label={t('voice.resume')}>
            <MicIcon className="size-5" />
          </Button>
        ) : (
          <Button type="button" size="icon-lg" variant="ghost" className="rounded-full" onClick={rec.pause} disabled={rec.phase === 'starting'} aria-label={t('voice.pauseRecording')}>
            <PauseIcon className="size-5" />
          </Button>
        )}
        <Button type="button" size="icon-lg" variant="ghost" className="rounded-full" onClick={() => void rec.stop('preview')} disabled={rec.phase === 'starting'} aria-label={t('voice.review')}>
          <SquareIcon className="size-4 fill-current" />
        </Button>
        <Button
          type="button"
          size="icon-lg"
          className="size-11 rounded-full"
          onClick={() => {
            setLocked(false);
            void send();
          }}
          disabled={rec.phase === 'starting'}
          aria-label={t('chat.send')}
          data-testid="voice-send"
        >
          <SendHorizontalIcon className="size-5 rtl:-scale-x-100" />
        </Button>
      </div>
    );
  }

  // Holding the mic.
  const cancelProgress = Math.min(1, -drag.dx / CANCEL_DISTANCE);
  const lockProgress = Math.min(1, -drag.dy / LOCK_DISTANCE);
  return (
    <div className="flex items-center gap-2 p-1.5 select-none" data-testid="voice-recording">
      <div className="flex min-w-0 flex-1 items-center gap-3 px-2 py-2">
        {live}
        <span
          className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground transition-opacity"
          style={{ transform: `translateX(${drag.dx * dirSign}px)`, opacity: 1 - cancelProgress * 0.8 }}
        >
          <ChevronLeftIcon className="size-4 animate-pulse rtl:-scale-x-100" />
          {t('voice.slideToCancel')}
        </span>
      </div>
      <div className="relative size-12 shrink-0">
        <div
          className="absolute bottom-full left-1/2 mb-3 flex flex-col items-center gap-0.5 rounded-full border bg-popover px-2 py-2 text-muted-foreground shadow-md"
          style={{ transform: `translate(-50%, ${drag.dy * 0.5}px)` }}
          aria-hidden
        >
          <LockIcon className={cn('size-4', lockProgress > 0.6 && 'text-primary')} />
          <ChevronUpIcon className="size-3.5 animate-bounce" />
        </div>
        <div
          className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-primary/20"
          style={{ transform: `translate(${drag.dx * dirSign}px, ${drag.dy}px) scale(1.25)` }}
          aria-hidden
        >
          <MicIcon className="size-5" />
        </div>
      </div>
    </div>
  );
}

/** Scrolling live level bars (newest at the end). */
function LiveBars({ levels, active }: { levels: number[]; active: boolean }) {
  const padded = Array.from({ length: LIVE_BARS }, (_, i) => levels[levels.length - LIVE_BARS + i] ?? 0);
  return (
    <div className="flex h-7 min-w-0 flex-1 items-center justify-end gap-[2px] overflow-hidden" aria-hidden>
      {padded.map((l, i) => (
        <span
          key={i}
          className={cn('w-[3px] shrink-0 rounded-full transition-[height] duration-75', active ? 'bg-primary' : 'bg-muted-foreground/50')}
          style={{ height: `${Math.max(10, Math.round(l * 100))}%` }}
        />
      ))}
    </div>
  );
}
