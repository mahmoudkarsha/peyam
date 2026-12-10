import { useCallback, useEffect, useRef, useState } from 'react';
import { audioContext, downsample, LIVE_MIN_PEAK, WAVE_BARS } from './audio';

export type RecorderPhase = 'idle' | 'starting' | 'recording' | 'paused' | 'preview';

export interface VoiceClip {
  blob: Blob;
  /** Object URL of `blob` for previewing; revoked by `reset()`. */
  url: string;
  mime: string;
  durationMs: number;
  peaks: number[];
}

/** cancel: discard. preview: keep it in `clip` to listen first. send: hand it back and go idle. */
export type StopMode = 'cancel' | 'preview' | 'send';

/** Live level bars shown while recording (newest last). */
export const LIVE_BARS = 36;
const SAMPLE_MS = 60;
const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];

export const voiceSupported = () =>
  typeof window !== 'undefined' && 'MediaRecorder' in window && Boolean(navigator.mediaDevices?.getUserMedia);

interface Session {
  stream: MediaStream;
  recorder: MediaRecorder;
  source: MediaStreamAudioSourceNode;
  analyser: AnalyserNode;
  chunks: Blob[];
  samples: number[];
  /** Recorded time before the current run (pauses excluded). */
  accumulated: number;
  runStartedAt: number | null;
  raf: number;
  lastSample: number;
}

const elapsedOf = (s: Session) => s.accumulated + (s.runStartedAt === null ? 0 : performance.now() - s.runStartedAt);

function teardown(s: Session) {
  cancelAnimationFrame(s.raf);
  s.stream.getTracks().forEach((t) => t.stop());
  s.source.disconnect();
}

/**
 * Voice-note recorder: MediaRecorder for the audio, an AnalyserNode for live levels.
 * `stop(mode)` resolves with the clip (null when cancelled or empty). Recording stops on its
 * own into `preview` when it reaches `maxMs`.
 */
export function useVoiceRecorder({ maxMs = 10 * 60_000 }: { maxMs?: number } = {}) {
  const [phase, setPhase] = useState<RecorderPhase>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);
  const [clip, setClip] = useState<VoiceClip | null>(null);
  const session = useRef<Session | null>(null);
  const stopping = useRef<Promise<VoiceClip | null> | null>(null);

  /** Stops recording (see StopMode). After `preview`, call `reset()` once the clip is sent or discarded. */
  const stop = useCallback((mode: StopMode): Promise<VoiceClip | null> => {
    if (stopping.current) return stopping.current;
    const s = session.current;
    if (!s) return Promise.resolve(null);
    const durationMs = elapsedOf(s);
    stopping.current = new Promise<VoiceClip | null>((resolve) => {
      const finish = () => {
        teardown(s);
        session.current = null;
        stopping.current = null;
        const mime = s.recorder.mimeType || 'audio/webm';
        if (mode === 'cancel' || s.chunks.length === 0) {
          setPhase('idle');
          setClip(null);
          resolve(null);
          return;
        }
        const blob = new Blob(s.chunks, { type: mime });
        const result: VoiceClip = { blob, url: '', mime, durationMs, peaks: downsample(s.samples, WAVE_BARS, LIVE_MIN_PEAK) };
        if (mode === 'send') {
          setClip(null);
          setElapsedMs(0);
          setLevels([]);
          setPhase('idle');
        } else {
          result.url = URL.createObjectURL(blob);
          setClip(result);
          setElapsedMs(durationMs);
          setPhase('preview');
        }
        resolve(result);
      };
      if (s.recorder.state === 'inactive') finish();
      else {
        s.recorder.addEventListener('stop', finish, { once: true });
        s.recorder.stop();
      }
    });
    return stopping.current;
  }, []);

  /** Asks for the microphone and starts recording. Resolves false when access is denied. */
  const start = useCallback(async (): Promise<boolean> => {
    if (session.current || stopping.current) return true;
    setPhase('starting');
    setClip(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch {
      setPhase('idle');
      return false;
    }
    const mime = MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m));
    const recorder = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32_000 } : undefined);
    const ac = audioContext();
    if (ac.state === 'suspended') void ac.resume();
    const source = ac.createMediaStreamSource(stream);
    const analyser = ac.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    const s: Session = {
      stream,
      recorder,
      source,
      analyser,
      chunks: [],
      samples: [],
      accumulated: 0,
      runStartedAt: performance.now(),
      raf: 0,
      lastSample: 0,
    };
    recorder.ondataavailable = (e) => {
      if (e.data.size) s.chunks.push(e.data);
    };
    recorder.start(250);
    session.current = s;
    setElapsedMs(0);
    setLevels([]);
    setPhase('recording');
    // Samples the input level for the live bars and enforces the length cap.
    const loop = () => {
      if (session.current !== s) return;
      const now = performance.now();
      if (s.runStartedAt !== null && now - s.lastSample >= SAMPLE_MS) {
        s.lastSample = now;
        const buf = new Float32Array(s.analyser.fftSize);
        s.analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += v * v;
        // RMS of speech sits around 0.02-0.2; lift it so quiet voices still move the bars.
        const level = Math.min(1, Math.sqrt(Math.sqrt(sum / buf.length)) * 1.6);
        s.samples.push(level);
        setLevels(s.samples.slice(-LIVE_BARS));
        const ms = elapsedOf(s);
        setElapsedMs(ms);
        if (ms >= maxMs) {
          void stop('preview');
          return;
        }
      }
      s.raf = requestAnimationFrame(loop);
    };
    s.raf = requestAnimationFrame(loop);
    return true;
  }, [maxMs, stop]);

  const pause = useCallback(() => {
    const s = session.current;
    if (!s || s.recorder.state !== 'recording') return;
    s.recorder.pause();
    s.accumulated = elapsedOf(s);
    s.runStartedAt = null;
    setElapsedMs(s.accumulated);
    setPhase('paused');
  }, []);

  const resume = useCallback(() => {
    const s = session.current;
    if (!s || s.recorder.state !== 'paused') return;
    s.recorder.resume();
    s.runStartedAt = performance.now();
    setPhase('recording');
  }, []);


  /** Back to idle after a preview was sent or discarded. */
  const reset = useCallback(() => {
    setClip((c) => {
      if (c?.url) URL.revokeObjectURL(c.url);
      return null;
    });
    setElapsedMs(0);
    setLevels([]);
    setPhase('idle');
  }, []);

  // Never leave the microphone on when the composer unmounts.
  useEffect(
    () => () => {
      const s = session.current;
      if (s) {
        s.recorder.onstop = null;
        if (s.recorder.state !== 'inactive') s.recorder.stop();
        teardown(s);
        session.current = null;
      }
    },
    [],
  );

  return { phase, elapsedMs, levels, clip, start, pause, resume, stop, reset };
}

/** File name and extension for a recorded clip. */
export function clipFile(clip: VoiceClip): File {
  const ext = clip.mime.includes('ogg') ? 'ogg' : clip.mime.includes('mp4') ? 'm4a' : 'webm';
  return new File([clip.blob], `voice-${Date.now()}.${ext}`, { type: clip.mime });
}
