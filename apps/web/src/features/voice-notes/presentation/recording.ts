import { downsample, LIVE_MIN_PEAK, WAVE_BARS } from "../domain/waveform";
import { audioContext } from "./audio-context";

/** A finished voice message. */
export interface Clip {
  file: File;
  durationMs: number;
  peaks: number[];
}

const SAMPLE_MS = 60;
const FORMATS = [
  "audio/webm;codecs=opus",
  "audio/ogg;codecs=opus",
  "audio/mp4",
];
const ENDINGS: Record<string, string> = {
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
};

/** Whether this browser can record. */
export function canRecord(): boolean {
  return (
    "MediaRecorder" in window && typeof navigator.mediaDevices === "object"
  );
}

/** One recording with its live levels, from the microphone to the clip. */
export class Recording {
  readonly #stream: MediaStream;
  readonly #recorder: MediaRecorder;
  readonly #source: MediaStreamAudioSourceNode;
  readonly #analyser: AnalyserNode;
  readonly #chunks: Blob[] = [];
  readonly samples: number[] = [];
  readonly #timer: ReturnType<typeof setInterval>;
  #before = 0;
  #since: number | undefined = performance.now();

  /** Asks for the microphone. Rejects when the person says no. */
  static async start(onSample: () => void): Promise<Recording> {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    return new Recording(stream, onSample);
  }

  private constructor(stream: MediaStream, onSample: () => void) {
    this.#stream = stream;
    const mimeType = FORMATS.find((each) =>
      MediaRecorder.isTypeSupported(each),
    );
    this.#recorder = new MediaRecorder(
      stream,
      mimeType ? { mimeType, audioBitsPerSecond: 32_000 } : undefined,
    );
    const context = audioContext();
    if (context.state === "suspended") void context.resume();
    this.#source = context.createMediaStreamSource(stream);
    this.#analyser = context.createAnalyser();
    this.#analyser.fftSize = 1024;
    this.#source.connect(this.#analyser);
    this.#recorder.ondataavailable = (event) => {
      if (event.data.size > 0) this.#chunks.push(event.data);
    };
    this.#recorder.start(250);
    this.#timer = setInterval(() => {
      if (this.#since === undefined) return;
      this.samples.push(this.#level());
      onSample();
    }, SAMPLE_MS);
  }

  /** The recorded time, without the pauses. */
  elapsedMs(): number {
    const running =
      this.#since === undefined ? 0 : performance.now() - this.#since;
    return this.#before + running;
  }

  pause(): void {
    if (this.#recorder.state !== "recording") return;
    this.#recorder.pause();
    this.#before = this.elapsedMs();
    this.#since = undefined;
  }

  resume(): void {
    if (this.#recorder.state !== "paused") return;
    this.#recorder.resume();
    this.#since = performance.now();
  }

  /** Ends the recording and lets the microphone go. `undefined` when nothing was heard. */
  async stop(): Promise<Clip | undefined> {
    const durationMs = this.elapsedMs();
    if (this.#recorder.state !== "inactive")
      await new Promise((resolve) => {
        this.#recorder.addEventListener("stop", resolve, { once: true });
        this.#recorder.stop();
      });
    this.close();
    if (this.#chunks.length === 0) return undefined;
    const type = (this.#recorder.mimeType || "audio/webm").split(";")[0] ?? "";
    const name = `voice-${String(Date.now())}.${ENDINGS[type] ?? "webm"}`;
    return {
      file: new File(this.#chunks, name, { type }),
      durationMs,
      peaks: downsample(this.samples, WAVE_BARS, LIVE_MIN_PEAK),
    };
  }

  /** Throws it away and lets the microphone go. */
  close(): void {
    clearInterval(this.#timer);
    if (this.#recorder.state !== "inactive") this.#recorder.stop();
    for (const track of this.#stream.getTracks()) track.stop();
    this.#source.disconnect();
  }

  #level(): number {
    const buffer = new Float32Array(this.#analyser.fftSize);
    this.#analyser.getFloatTimeDomainData(buffer);
    let sum = 0;
    for (const value of buffer) sum += value * value;
    // Speech is quiet; the roots lift it, so that a soft voice still moves the bars.
    return Math.min(1, Math.sqrt(Math.sqrt(sum / buffer.length)) * 1.6);
  }
}
