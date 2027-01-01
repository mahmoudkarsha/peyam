import { useEffect, useRef, useState, type RefObject } from "react";
import { Recording, type Clip } from "./recording";

/** What the recorder does now. */
export type RecorderPhase = "idle" | "recording" | "paused" | "preview";

/** A recording stops by itself into the preview after this long. */
const LONGEST_MS = 10 * 60_000;
const LIVE_BARS = 36;

interface State {
  phase: RecorderPhase;
  elapsedMs: number;
  levels: number[];
  clip?: Clip;
}

const IDLE: State = { phase: "idle", elapsedMs: 0, levels: [] };

function previewOf(clip: Clip | undefined): State {
  return clip
    ? { phase: "preview", elapsedMs: clip.durationMs, levels: [], clip }
    : IDLE;
}

function sampleOf(recording: Recording, elapsedMs: number) {
  return { elapsedMs, levels: recording.samples.slice(-LIVE_BARS) };
}

/** Never leaves the microphone on. */
function useReleasedAtEnd(
  recording: RefObject<Promise<Recording> | undefined>,
) {
  useEffect(
    () => () => {
      void recording.current?.then((each) => {
        each.close();
      });
    },
    [recording],
  );
}

async function pauseRecording(
  recording: Promise<Recording> | undefined,
  isPaused: boolean,
): Promise<void> {
  const current = await recording;
  if (isPaused) current?.pause();
  else current?.resume();
}

/** The running recording, which is let go when the composer goes. */
function useRunning() {
  const recording = useRef<Promise<Recording> | undefined>(undefined);
  useReleasedAtEnd(recording);
  const take = async (): Promise<Clip | undefined> => {
    const current = recording.current;
    recording.current = undefined;
    return (await current)?.stop();
  };
  /** @returns `false` when the microphone is refused. */
  const begin = async (onSample: () => void): Promise<boolean> => {
    recording.current = Recording.start(onSample);
    try {
      await recording.current;
      return true;
    } catch {
      recording.current = undefined;
      return false;
    }
  };
  return { recording, take, begin };
}

/** The state of the recorder of voice messages. */
export function useRecorder() {
  const [state, setState] = useState(IDLE);
  const { recording, take, begin } = useRunning();

  const review = async () => {
    setState(previewOf(await take()));
  };

  const onSample = () => {
    void recording.current?.then((each) => {
      const elapsedMs = each.elapsedMs();
      setState((now) => ({ ...now, ...sampleOf(each, elapsedMs) }));
      if (elapsedMs >= LONGEST_MS) void review();
    });
  };

  const start = async (): Promise<boolean> => {
    if (recording.current) return true;
    setState({ ...IDLE, phase: "recording" });
    const isStarted = await begin(onSample);
    if (!isStarted) setState(IDLE);
    return isStarted;
  };

  const setPaused = (isPaused: boolean) => {
    void pauseRecording(recording.current, isPaused).then(() => {
      setState((now) => ({
        ...now,
        phase: isPaused ? "paused" : "recording",
      }));
    });
  };

  return {
    ...state,
    start,
    review,
    pause: () => {
      setPaused(true);
    },
    resume: () => {
      setPaused(false);
    },
    /** Stops and hands the clip back. */
    finish: async (): Promise<Clip | undefined> => {
      const clip = state.clip ?? (await take());
      setState(IDLE);
      return clip;
    },
    discard: () => {
      void take();
      setState(IDLE);
    },
  };
}

/** The recorder, as the row of the composer gets it. */
export type Recorder = ReturnType<typeof useRecorder>;
