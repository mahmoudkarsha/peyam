import type { Track } from 'livekit-client';
import { type ComponentProps, type ReactNode, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

/** Plays a MediaStream (P2P path). */
export function StreamVideo({ stream, className, muted }: { stream: MediaStream | null; className: string; muted?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} className={className} autoPlay playsInline muted={muted} />;
}

export function StreamAudio({ stream }: { stream: MediaStream | null }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  return <audio ref={ref} autoPlay />;
}

/** Plays a LiveKit video track (SFU path). Audio tracks are attached by the store. */
export function TrackVideo({ track, className }: { track: Track; className: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);
  return <video ref={ref} className={className} autoPlay playsInline muted />;
}

/** Persistent "this call is being recorded" badge. It has no close button on purpose. */
export function RecordingIndicator() {
  const { t } = useTranslation();
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white shadow"
      role="status"
      title={t('call.recordingNotice')}
      data-testid="rec-indicator"
    >
      <RecDot className="bg-white" />
      {t('call.recordingActive')}
    </span>
  );
}

/** Pulsing red "recording" dot. */
export function RecDot({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-2.5 shrink-0 rounded-full bg-red-500 motion-safe:animate-pulse', className)}
    />
  );
}

type CallTone = 'default' | 'off' | 'on' | 'danger' | 'accept';

/** Round call control with a tooltip. `tone`: off = muted/disabled device, on = active toggle. */
export function CallButton({
  tone = 'default',
  label,
  children,
  className,
  ...props
}: { tone?: CallTone; label: string; children: ReactNode } & ComponentProps<'button'>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            'grid size-13 shrink-0 place-items-center rounded-full transition-all outline-none focus-visible:ring-3 focus-visible:ring-white/40 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-[22px]',
            tone === 'default' && 'bg-white/12 text-white hover:bg-white/20',
            tone === 'off' && 'bg-white text-zinc-900 hover:bg-white/90',
            tone === 'on' && 'bg-primary text-primary-foreground hover:bg-primary/90',
            tone === 'danger' && 'bg-red-600 text-white hover:bg-red-500',
            tone === 'accept' && 'bg-emerald-600 text-white hover:bg-emerald-500',
            className,
          )}
          {...props}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** Dark call surface: full screen, or a floating card when `compact`. */
export function CallShell({
  compact,
  children,
  className,
  ...props
}: { compact?: boolean; children: ReactNode } & ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'dark fixed z-50 flex flex-col bg-zinc-950 text-white',
        compact
          ? 'end-4 bottom-4 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl shadow-2xl ring-1 ring-white/10'
          : 'inset-0',
        className,
      )}
      data-compact={compact || undefined}
      {...props}
    >
      {children}
    </div>
  );
}

/** Row of call controls at the bottom of a call surface. */
export function CallControls({ children, compact }: { children: ReactNode; compact?: boolean }) {
  return (
    <div className={cn('relative z-10 flex shrink-0 flex-wrap items-center justify-center', compact ? 'gap-2 p-3 [&>button]:size-11' : 'gap-4 p-5')}>
      {children}
    </div>
  );
}

/** "mm:ss" or "h:mm:ss". */
export function clock(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** True when the user just closed the screen picker (not an error worth a toast). */
export function isPickerCancel(err: unknown): boolean {
  const name = (err as { name?: string })?.name;
  return name === 'NotAllowedError' || name === 'AbortError';
}
