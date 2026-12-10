import { type KeyboardEvent, type PointerEvent, useRef } from 'react';
import { cn } from 'cn';

/**
 * Voice-note bars. Bars before `progress` (0..1) use the played colour. With `onSeek` the
 * waveform is a slider: click or drag to seek, arrow keys step 5%. Follows the text direction.
 */
export function Waveform({
  peaks,
  progress = 0,
  onSeek,
  label,
  valueText,
  className,
  playedClassName = 'bg-current',
  restClassName = 'bg-current opacity-35',
}: {
  peaks: number[];
  progress?: number;
  onSeek?: (ratio: number) => void;
  label?: string;
  valueText?: string;
  className?: string;
  playedClassName?: string;
  restClassName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const ratioAt = (clientX: number) => {
    const el = ref.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    const rtl = getComputedStyle(el).direction === 'rtl';
    const x = rtl ? r.right - clientX : clientX - r.left;
    return Math.min(1, Math.max(0, x / r.width));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!onSeek) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = true;
    onSeek(ratioAt(e.clientX));
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (onSeek && dragging.current) onSeek(ratioAt(e.clientX));
  };
  const onPointerUp = () => {
    dragging.current = false;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!onSeek) return;
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    const fwd = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === fwd || e.key === 'ArrowUp') onSeek(Math.min(1, progress + 0.05));
    else if (e.key === back || e.key === 'ArrowDown') onSeek(Math.max(0, progress - 0.05));
    else if (e.key === 'Home') onSeek(0);
    else if (e.key === 'End') onSeek(1);
    else return;
    e.preventDefault();
  };

  const played = Math.round(progress * peaks.length);
  return (
    <div
      ref={ref}
      className={cn('flex h-8 min-w-0 flex-1 touch-none items-center gap-[2px]', onSeek && 'cursor-pointer', className)}
      {...(onSeek
        ? {
            role: 'slider',
            tabIndex: 0,
            'aria-label': label,
            'aria-valuemin': 0,
            'aria-valuemax': 100,
            'aria-valuenow': Math.round(progress * 100),
            'aria-valuetext': valueText,
            onPointerDown,
            onPointerMove,
            onPointerUp,
            onPointerCancel: onPointerUp,
            onKeyDown,
          }
        : { 'aria-hidden': true })}
    >
      {peaks.map((p, i) => (
        <span
          key={i}
          className={cn(
            'min-w-[2px] flex-1 rounded-full transition-[height] duration-150',
            i < played ? playedClassName : restClassName,
          )}
          style={{ height: `${Math.max(12, Math.round(p * 100))}%` }}
        />
      ))}
    </div>
  );
}
