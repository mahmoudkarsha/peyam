import { create } from 'zustand';

/** Bars drawn for a voice note (recording preview and message bubble). */
export const WAVE_BARS = 44;

let ctx: AudioContext | null = null;
/** One shared AudioContext (browsers limit how many a page may open). */
export function audioContext(): AudioContext {
  ctx ??= new AudioContext();
  return ctx;
}

/** Block RMS (0..1 amplitude) treated as full height: about -34 dBFS. */
export const DECODED_MIN_PEAK = 0.02;
/** Live recorder level (0..1, already perceptually scaled) treated as full height. */
export const LIVE_MIN_PEAK = 0.6;

/**
 * Averages `values` into `n` buckets and normalises to 0..1 (with a small floor so silence still shows).
 * `minPeak` is the quietest level treated as full height, so near-silence stays flat instead of being
 * stretched to the top.
 */
export function downsample(values: ArrayLike<number>, n = WAVE_BARS, minPeak = 1e-6): number[] {
  if (values.length === 0) return Array.from({ length: n }, () => 0.08);
  const out: number[] = [];
  const size = values.length / n;
  for (let i = 0; i < n; i++) {
    const from = Math.floor(i * size);
    const to = Math.max(from + 1, Math.floor((i + 1) * size));
    let sum = 0;
    let count = 0;
    for (let j = from; j < to && j < values.length; j++) {
      sum += values[j]!;
      count++;
    }
    out.push(count ? sum / count : 0);
  }
  const max = Math.max(...out, minPeak);
  return out.map((v) => Math.max(0.08, Math.min(1, v / max)));
}

export interface Waveform {
  peaks: number[];
  durationSec: number;
  /** Local copy of the audio: recorder WebM has no seek index, so seeking a local blob is reliable. */
  blobUrl: string;
}

const cache = new Map<string, Promise<Waveform>>();

/** Fetches and decodes an audio file into bar peaks, its duration and a local blob URL. Cached per URL. */
export function loadWaveform(url: string): Promise<Waveform> {
  let p = cache.get(url);
  if (!p) {
    p = (async () => {
      const res = await fetch(url, { credentials: 'same-origin' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = await res.arrayBuffer();
      const blobUrl = URL.createObjectURL(new Blob([bytes], { type: res.headers.get('content-type') ?? 'audio/webm' }));
      // decodeAudioData detaches its buffer, so it gets a copy.
      const buf = await audioContext().decodeAudioData(bytes.slice(0));
      const data = buf.getChannelData(0);
      // RMS per block keeps the shape readable for speech.
      const blocks = Math.min(data.length, WAVE_BARS * 16);
      const block = Math.floor(data.length / blocks) || 1;
      const rms = new Float32Array(blocks);
      for (let b = 0; b < blocks; b++) {
        let s = 0;
        const start = b * block;
        for (let i = 0; i < block; i++) {
          const v = data[start + i] ?? 0;
          s += v * v;
        }
        rms[b] = Math.sqrt(s / block);
      }
      return { peaks: downsample(rms, WAVE_BARS, DECODED_MIN_PEAK), durationSec: buf.duration, blobUrl };
    })();
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

/** m:ss (or h:mm:ss) for a number of seconds. */
export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(totalSec) ? totalSec : 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export const SPEEDS = [1, 1.5, 2] as const;
export type Speed = (typeof SPEEDS)[number];
const SPEED_KEY = 'messenger.voiceSpeed';

function readSpeed(): Speed {
  try {
    const v = Number(localStorage.getItem(SPEED_KEY));
    if ((SPEEDS as readonly number[]).includes(v)) return v as Speed;
  } catch {
    /* ignore */
  }
  return 1;
}

interface VoicePlayback {
  /** Id of the player currently playing, so starting one pauses the others. */
  playing: string | null;
  speed: Speed;
  setPlaying(id: string | null): void;
  cycleSpeed(): void;
}

export const useVoicePlayback = create<VoicePlayback>((set, get) => ({
  playing: null,
  speed: readSpeed(),
  setPlaying: (playing) => set({ playing }),
  cycleSpeed() {
    const next = SPEEDS[(SPEEDS.indexOf(get().speed) + 1) % SPEEDS.length]!;
    try {
      localStorage.setItem(SPEED_KEY, String(next));
    } catch {
      /* ignore */
    }
    set({ speed: next });
  },
}));
