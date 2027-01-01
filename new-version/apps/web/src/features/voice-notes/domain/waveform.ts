/** Bars of the waveform of a voice message. */
export const WAVE_BARS = 44;

/** The loudness of a decoded block that counts as full height: about -34 dBFS. */
export const DECODED_MIN_PEAK = 0.02;
/** The level of the live recorder that counts as full height. */
export const LIVE_MIN_PEAK = 0.6;

/**
 * Averages values into buckets and brings them to 0..1, with a floor so that silence still shows. `minPeak` is the quietest
 * level that counts as full height, so that near silence stays flat instead of being stretched to the top.
 */
export function downsample(
  values: ArrayLike<number>,
  buckets = WAVE_BARS,
  minPeak = 1e-6,
): number[] {
  if (values.length === 0) return Array.from({ length: buckets }, () => 0.08);
  const size = values.length / buckets;
  const means = Array.from({ length: buckets }, (_, bucket) => {
    const from = Math.floor(bucket * size);
    const to = Math.max(from + 1, Math.floor((bucket + 1) * size));
    return meanOf(values, from, Math.min(to, values.length));
  });
  const max = Math.max(...means, minPeak);
  return means.map((value) => Math.max(0.08, Math.min(1, value / max)));
}

function meanOf(values: ArrayLike<number>, from: number, to: number): number {
  let sum = 0;
  for (let index = from; index < to; index += 1) sum += values[index] ?? 0;
  return to > from ? sum / (to - from) : 0;
}

/** The loudness of the samples of a sound, block by block. */
export function loudness(samples: Float32Array): number[] {
  const blocks = Math.min(samples.length, WAVE_BARS * 16);
  const size = Math.floor(samples.length / blocks) || 1;
  return Array.from({ length: blocks }, (_, block) => {
    let sum = 0;
    for (let index = 0; index < size; index += 1)
      sum += (samples[block * size + index] ?? 0) ** 2;
    return Math.sqrt(sum / size);
  });
}

/** `m:ss`, or `h:mm:ss`. */
export function formatClock(totalSeconds: number): string {
  const seconds = Number.isFinite(totalSeconds)
    ? Math.max(0, Math.floor(totalSeconds))
    : 0;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return hours > 0
    ? `${String(hours)}:${String(minutes).padStart(2, "0")}:${rest}`
    : `${String(minutes)}:${rest}`;
}

/** The speeds of listening. */
export const SPEEDS = [1, 1.5, 2] as const;

/** The speed after this one, round and round. */
export function nextSpeed(speed: number): number {
  const at = SPEEDS.findIndex((each) => each === speed);
  return SPEEDS[(at + 1) % SPEEDS.length] ?? 1;
}

/** Bars to show while the real ones load, the same for the same message. */
export function placeholderPeaks(seed: string): number[] {
  let hash = 2_166_136_261;
  for (const letter of seed)
    hash = Math.imul(hash ^ (letter.codePointAt(0) ?? 0), 16_777_619);
  return Array.from({ length: WAVE_BARS }, (_, index) => {
    hash = Math.imul(hash ^ (hash >>> 13), 0x5bd1e995) + index;
    return 0.25 + ((hash >>> 0) % 1000) / 1600;
  });
}
