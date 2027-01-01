import { Button } from "@newstarters/talk-ui/primitives/button";
import { MicIcon } from "lucide-react";
import {
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { canRecord } from "./recording";
import { RecordingRow } from "./recording-row";
import { useHold } from "./use-hold";
import { useRecorder } from "./use-recorder";

/** Shorter holds are a slip of the finger, and are dropped. */
const SHORTEST_MS = 600;

/** What the buttons of the recorder do. */
function useRecording(
  recorder: ReturnType<typeof useRecorder>,
  setLocked: (isLocked: boolean) => void,
  onSend: (file: File) => void,
) {
  const { t } = useTranslation();
  const start = async () => {
    if (await recorder.start()) return;
    setLocked(false);
    toast.error(t("voiceNotes.denied"));
  };
  const send = async () => {
    const clip = await recorder.finish();
    setLocked(false);
    if (!clip) return;
    if (clip.durationMs < SHORTEST_MS) toast(t("voiceNotes.holdHint"));
    else onSend(clip.file);
  };
  const cancel = () => {
    setLocked(false);
    recorder.discard();
  };
  return { start, send, cancel };
}

/**
 * Voice messages in the composer. Holding the microphone records: let go to send, slide back to cancel, swipe up to go on
 * without holding. A tap, or Enter, records without holding, with pause, review and delete. While nothing is recorded it
 * draws `children(microphone)`, the usual row of the composer.
 */
export function VoiceRecorder({
  onSend,
  children,
}: {
  onSend: (file: File) => void;
  children: (microphone: ReactNode) => ReactNode;
}) {
  const recorder = useRecorder();
  const [isLocked, setLocked] = useState(false);

  const { start, send, cancel } = useRecording(recorder, setLocked, onSend);
  const hold = useHold({
    start: () => void start(),
    release: () => void send(),
    cancel,
    lock: () => {
      setLocked(true);
    },
  });

  if (!canRecord()) return children(null);
  if (recorder.phase !== "idle")
    return (
      <RecordingRow
        recorder={recorder}
        isLocked={isLocked || !hold.isHeld}
        onSend={() => void send()}
        onCancel={cancel}
      />
    );
  return children(
    <MicButton
      onPointerDown={hold.onPointerDown}
      onPress={() => {
        setLocked(true);
        void start();
      }}
    />,
  );
}

function MicButton({
  onPointerDown,
  onPress,
}: {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  /** Enter or Space; a finger or mouse goes through `onPointerDown`. */
  onPress: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Button
      variant="ghost"
      size="icon"
      className="touch-none select-none"
      aria-label={t("voiceNotes.record")}
      aria-description={t("voiceNotes.holdHint")}
      tooltip={t("voiceNotes.holdHint")}
      onPointerDown={onPointerDown}
      onContextMenu={(event) => {
        event.preventDefault();
      }}
      onClick={(event) => {
        if (event.detail === 0) onPress();
      }}
    >
      <MicIcon aria-hidden />
    </Button>
  );
}
