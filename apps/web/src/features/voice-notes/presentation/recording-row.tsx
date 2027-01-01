import { Button } from "@newstarters/talk-ui/primitives/button";
import { cn } from "cn";
import {
  ChevronLeftIcon,
  MicIcon,
  PauseIcon,
  SendHorizontalIcon,
  SquareIcon,
  Trash2Icon,
} from "lucide-react";
import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { formatClock } from "../domain/waveform";
import type { Clip } from "./recording";
import type { Recorder } from "./use-recorder";
import { VoicePlayer } from "./voice-player";

interface RowProps {
  recorder: Recorder;
  isLocked: boolean;
  onSend: () => void;
  onCancel: () => void;
}

/** What the composer shows while a voice message is recorded or reviewed. */
export function RecordingRow({
  recorder,
  isLocked,
  onSend,
  onCancel,
}: RowProps) {
  const { t } = useTranslation();
  const { phase, clip, elapsedMs, levels } = recorder;
  return (
    <div
      className="flex items-center gap-1 p-1"
      role="group"
      aria-label={t("voiceNotes.recording")}
    >
      <Button
        variant="destructive"
        size="icon"
        aria-label={t("voiceNotes.discard")}
        onClick={onCancel}
      >
        <Trash2Icon aria-hidden />
      </Button>
      <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-muted px-3 py-1">
        {clip ? (
          <Preview clip={clip} />
        ) : (
          <Live
            elapsedMs={elapsedMs}
            levels={levels}
            isPaused={phase === "paused"}
          />
        )}
        {!isLocked && (
          <span className="flex shrink-0 items-center text-xs text-muted-foreground">
            <ChevronLeftIcon aria-hidden className="size-4 rtl:rotate-180" />
            {t("voiceNotes.slideToCancel")}
          </span>
        )}
      </div>
      {isLocked && !clip && <Controls recorder={recorder} />}
      <Button size="icon" aria-label={t("voiceNotes.send")} onClick={onSend}>
        <SendHorizontalIcon aria-hidden className="rtl:rotate-180" />
      </Button>
    </div>
  );
}

function Controls({ recorder }: { recorder: Recorder }) {
  const { t } = useTranslation();
  const isPaused = recorder.phase === "paused";
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t(
          isPaused ? "voiceNotes.resume" : "voiceNotes.pauseRecording",
        )}
        onClick={isPaused ? recorder.resume : recorder.pause}
      >
        {isPaused ? <MicIcon aria-hidden /> : <PauseIcon aria-hidden />}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("voiceNotes.review")}
        onClick={() => void recorder.review()}
      >
        <SquareIcon aria-hidden />
      </Button>
    </>
  );
}

function Live({
  elapsedMs,
  levels,
  isPaused,
}: {
  elapsedMs: number;
  levels: readonly number[];
  isPaused: boolean;
}) {
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "size-2.5 shrink-0 rounded-full",
          isPaused ? "bg-muted-foreground" : "animate-pulse bg-destructive",
        )}
      />
      <span role="timer" dir="ltr" className="shrink-0 text-sm tabular-nums">
        {formatClock(elapsedMs / 1000)}
      </span>
      <div
        aria-hidden
        className="flex h-7 min-w-0 flex-1 items-center justify-end gap-[2px] overflow-hidden"
      >
        {levels.map((level, index) => (
          <span
            // oxlint-disable-next-line react/no-array-index-key -- the bars have no identity but their place
            key={index}
            className="w-[3px] shrink-0 rounded-full bg-primary"
            style={{
              height: `${String(Math.max(10, Math.round(level * 100)))}%`,
            }}
          />
        ))}
      </div>
    </>
  );
}

function Preview({ clip }: { clip: Clip }) {
  const url = useMemo(() => URL.createObjectURL(clip.file), [clip.file]);
  useEffect(
    () => () => {
      URL.revokeObjectURL(url);
    },
    [url],
  );
  return (
    <VoicePlayer
      id={url}
      src={url}
      known={{ peaks: clip.peaks, durationSeconds: clip.durationMs / 1000 }}
    />
  );
}
