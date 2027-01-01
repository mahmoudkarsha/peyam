/** What matters of one entry of `RTCPeerConnection.getStats()`. */
export interface StatisticsEntry {
  type: string;
  kind?: string;
  audioLevel?: number;
  framesReceived?: number;
  bytesReceived?: number;
}

/** What the statistics of a direct connection say. */
export interface Heard {
  /** How many pictures have arrived so far. */
  frames: number;
  iSpeak: boolean;
  otherSpeaks: boolean;
}

/** From here on it is a voice and not the noise of a room. The browser counts from 0 to 1. */
const VOICE = 0.02;

const speaks = (entries: readonly StatisticsEntry[], type: string): boolean =>
  entries.some(
    (entry) =>
      entry.type === type &&
      entry.kind === "audio" &&
      (entry.audioLevel ?? 0) > VOICE,
  );

/** Reads who speaks and whether pictures arrive. */
export function readStatistics(entries: readonly StatisticsEntry[]): Heard {
  const video = entries.find(
    ({ type, kind }) => type === "inbound-rtp" && kind === "video",
  );
  return {
    frames: video?.framesReceived ?? 0,
    iSpeak: speaks(entries, "media-source"),
    otherSpeaks: speaks(entries, "inbound-rtp"),
  };
}
