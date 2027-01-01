import { useEffect, useState, type RefObject } from "react";
import {
  DECODED_MIN_PEAK,
  downsample,
  loudness,
  WAVE_BARS,
} from "../domain/waveform";
import { audioContext } from "./audio-context";

/** A decoded voice message. */
export interface Sound {
  peaks: number[];
  durationSeconds: number;
  /** A copy in the browser: the recorder's WebM has no index, so seeking only works in a local copy. */
  url: string;
}

async function decode(bytes: ArrayBuffer): Promise<Sound> {
  const url = URL.createObjectURL(new Blob([bytes]));
  // Decoding takes the buffer away, so it gets a copy.
  const buffer = await audioContext().decodeAudioData(bytes.slice(0));
  const peaks = downsample(
    loudness(buffer.getChannelData(0)),
    WAVE_BARS,
    DECODED_MIN_PEAK,
  );
  return { peaks, durationSeconds: buffer.duration, url };
}

/** Loads and decodes the sound once its bubble comes into view. */
export function useWaveform(
  root: RefObject<Element | null>,
  load: (() => Promise<ArrayBuffer>) | undefined,
) {
  const [sound, setSound] = useState<Sound>();
  const [hasFailed, setFailed] = useState(false);

  useEffect(() => {
    const element = root.current;
    if (!load || !element || !("IntersectionObserver" in window)) return;
    let isGone = false;
    let url: string | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        load()
          .then(decode)
          .then(
            (decoded) => {
              url = decoded.url;
              if (!isGone) setSound(decoded);
            },
            () => {
              if (!isGone) setFailed(true);
            },
          );
      },
      { rootMargin: "200px" },
    );
    observer.observe(element);
    return () => {
      isGone = true;
      observer.disconnect();
      if (url !== undefined) URL.revokeObjectURL(url);
    };
  }, [root, load]);

  return { sound, hasFailed };
}
