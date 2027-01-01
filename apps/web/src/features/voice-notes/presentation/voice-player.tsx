import { Button } from "@newstarters/talk-ui/primitives/button";
import { PauseIcon, PlayIcon } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { formatClock, placeholderPeaks } from "../domain/waveform";
import { cycleSpeed } from "./playback";
import { usePlayer } from "./use-player";
import { useWaveform } from "./use-waveform";
import { Waveform } from "./waveform";

/** A voice message: play and pause, the bars to seek in, the time and the speed. */
export function VoicePlayer({
  id,
  src,
  load,
  known,
}: {
  id: string;
  /** Where the sound comes from while its bytes aren't loaded. */
  src: string;
  /** Loads the bytes for the bars. Keep the same function, or it loads again. */
  load?: (() => Promise<ArrayBuffer>) | undefined;
  /** What the recorder already knows, before anything is sent. */
  known?: { peaks: number[]; durationSeconds: number };
}) {
  const { t } = useTranslation();
  const root = useRef<HTMLDivElement>(null);
  const { sound, hasFailed } = useWaveform(root, known ? undefined : load);
  const wave = known ?? sound;
  const player = usePlayer(id, sound?.url ?? src, wave?.durationSeconds ?? 0);
  const { current, duration, isPlaying, rate } = player;
  const progress = duration > 0 ? Math.min(1, current / duration) : 0;
  const isBroken = player.hasFailed || (hasFailed && duration === 0);
  return (
    <div
      ref={root}
      dir="inherit"
      className="flex w-64 max-w-full items-center gap-2"
    >
      <PlayButton isPlaying={isPlaying} onClick={player.toggle} />
      <div className="min-w-0 flex-1">
        <Waveform
          peaks={wave?.peaks ?? placeholderPeaks(id)}
          progress={progress}
          onSeek={player.seek}
          label={t("voiceNotes.seek")}
          valueText={`${formatClock(current)} / ${formatClock(duration)}`}
        />
        <Footer
          text={
            isBroken
              ? t("voiceNotes.unavailable")
              : formatClock(isPlaying || current > 0 ? current : duration)
          }
          rate={rate}
        />
      </div>
    </div>
  );
}

function Footer({ text, rate }: { text: string; rate: number }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-between text-xs tabular-nums">
      <span dir="ltr">{text}</span>
      <button
        type="button"
        className="min-h-6 min-w-8 rounded-full font-semibold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={t("voiceNotes.speed", { speed: rate })}
        onClick={cycleSpeed}
      >
        <span dir="ltr">{rate}×</span>
      </button>
    </div>
  );
}

function PlayButton({
  isPlaying,
  onClick,
}: {
  isPlaying: boolean;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Button
      variant="secondary"
      size="icon"
      aria-label={t(isPlaying ? "voiceNotes.pause" : "voiceNotes.play")}
      onClick={onClick}
    >
      {isPlaying ? (
        <PauseIcon aria-hidden />
      ) : (
        <PlayIcon aria-hidden className="rtl:rotate-180" />
      )}
    </Button>
  );
}
