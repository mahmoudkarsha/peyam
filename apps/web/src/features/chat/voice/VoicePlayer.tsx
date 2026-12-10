import { PauseIcon, PlayIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Spinner } from '@/components/ui/spinner';
import { formatClock, loadWaveform, useVoicePlayback, WAVE_BARS, type Waveform as WaveData } from './audio';
import { Waveform } from './Waveform';

/** Placeholder bars while a waveform loads, stable per id. */
function placeholderPeaks(id: string): number[] {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return Array.from({ length: WAVE_BARS }, (_, i) => {
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) + i;
    return 0.25 + ((h >>> 0) % 1000) / 1600;
  });
}

type Source =
  /** A stored voice note: the waveform is decoded on first view. */
  | { src: string }
  /** A local recording (preview before sending). */
  | { blobUrl: string; peaks: number[]; durationSec: number };

/**
 * Voice-note player: play/pause, waveform with seeking, elapsed/total time and 1x/1.5x/2x speed.
 * Starting one player pauses any other.
 */
export function VoicePlayer({
  id,
  source,
  tone = 'in',
  className,
}: {
  id: string;
  source: Source;
  tone?: 'in' | 'out' | 'neutral';
  className?: string;
}) {
  const { t } = useTranslation();
  const playingId = useVoicePlayback((s) => s.playing);
  const setPlaying = useVoicePlayback((s) => s.setPlaying);
  const speed = useVoicePlayback((s) => s.speed);
  const cycleSpeed = useVoicePlayback((s) => s.cycleSpeed);
  const known: WaveData | null =
    'blobUrl' in source ? { peaks: source.peaks, durationSec: source.durationSec, blobUrl: source.blobUrl } : null;
  const [loaded, setLoaded] = useState<WaveData | null>(null);
  const [failed, setFailed] = useState(false);
  const [current, setCurrent] = useState(0);
  const [metaDuration, setMetaDuration] = useState(0);
  const [buffering, setBuffering] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const placeholder = useMemo(() => placeholderPeaks(id), [id]);
  const remote = 'src' in source ? source.src : null;
  const wave = known ?? loaded;
  const playing = playingId === id;
  const duration = wave?.durationSec || metaDuration;

  // Decode the waveform once the bubble scrolls into view.
  useEffect(() => {
    if (!remote || !rootRef.current) return;
    let cancelled = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        loadWaveform(remote).then(
          (w) => !cancelled && setLoaded(w),
          () => !cancelled && setFailed(true),
        );
      },
      { rootMargin: '200px' },
    );
    io.observe(rootRef.current);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [remote]);

  // Pause when another player starts; stop and release on unmount.
  useEffect(() => {
    if (!playing) audio.current?.pause();
  }, [playing]);
  useEffect(() => {
    if (audio.current) audio.current.playbackRate = speed;
  }, [speed]);
  useEffect(
    () => () => {
      const a = audio.current;
      if (a) {
        a.pause();
        a.removeAttribute('src');
      }
      if (useVoicePlayback.getState().playing === id) useVoicePlayback.getState().setPlaying(null);
    },
    [id],
  );

  // Smooth progress while playing.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const step = () => {
      if (audio.current) setCurrent(audio.current.currentTime);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const ensureAudio = () => {
    if (audio.current) return audio.current;
    const url = wave?.blobUrl ?? remote ?? '';
    const a = new Audio(url);
    a.preload = 'auto';
    a.playbackRate = useVoicePlayback.getState().speed;
    a.onloadedmetadata = () => Number.isFinite(a.duration) && setMetaDuration(a.duration);
    a.onwaiting = () => setBuffering(true);
    a.onplaying = () => setBuffering(false);
    a.onended = () => {
      setBuffering(false);
      setCurrent(0);
      a.currentTime = 0;
      if (useVoicePlayback.getState().playing === id) useVoicePlayback.getState().setPlaying(null);
    };
    a.onerror = () => {
      setBuffering(false);
      setFailed(true);
      if (useVoicePlayback.getState().playing === id) useVoicePlayback.getState().setPlaying(null);
    };
    audio.current = a;
    return a;
  };

  const toggle = () => {
    const a = ensureAudio();
    if (playing) {
      a.pause();
      setPlaying(null);
    } else {
      setPlaying(id);
      void a.play().catch(() => setPlaying(null));
    }
  };

  const seek = (ratio: number) => {
    if (!duration) return;
    const a = ensureAudio();
    a.currentTime = ratio * duration;
    setCurrent(a.currentTime);
  };

  const progress = duration ? Math.min(1, current / duration) : 0;
  const shown = playing || current > 0 ? current : duration;
  const toneBtn =
    tone === 'out'
      ? 'bg-bubble-out-foreground text-bubble-out hover:bg-bubble-out-foreground/90'
      : 'bg-primary text-primary-foreground hover:bg-primary/90';
  const played =
    tone === 'out' ? 'bg-bubble-out-foreground' : tone === 'in' ? 'bg-primary' : 'bg-foreground';
  const rest =
    tone === 'out' ? 'bg-bubble-out-foreground/40' : 'bg-muted-foreground/35';

  return (
    <div ref={rootRef} className={cn('flex w-64 max-w-full items-center gap-2.5', className)} data-testid="voice-player">
      <button
        type="button"
        onClick={toggle}
        className={cn(
          'grid size-10 shrink-0 place-items-center rounded-full transition-transform active:scale-95',
          toneBtn,
        )}
        aria-label={playing ? t('voice.pause') : t('voice.play')}
      >
        {buffering && playing ? (
          <Spinner className="size-4" />
        ) : playing ? (
          <PauseIcon className="size-4 fill-current" />
        ) : (
          <PlayIcon className="size-4 translate-x-px fill-current rtl:-translate-x-px" />
        )}
      </button>
      <div className="min-w-0 flex-1">
        <Waveform
          peaks={wave?.peaks ?? placeholder}
          progress={progress}
          onSeek={duration ? seek : undefined}
          label={t('voice.seek')}
          valueText={`${formatClock(current)} / ${formatClock(duration)}`}
          className={cn('h-7', !wave && !failed && 'animate-pulse')}
          playedClassName={played}
          restClassName={rest}
        />
        <div className="mt-0.5 flex items-center justify-between text-[11px] leading-4 tabular-nums opacity-80">
          <span>{failed && !duration ? t('voice.unavailable') : formatClock(shown)}</span>
          <button
            type="button"
            onClick={cycleSpeed}
            className="rounded-full px-1.5 font-semibold hover:bg-black/10 dark:hover:bg-white/10"
            aria-label={t('voice.speed', { speed })}
          >
            {speed}×
          </button>
        </div>
      </div>
    </div>
  );
}
