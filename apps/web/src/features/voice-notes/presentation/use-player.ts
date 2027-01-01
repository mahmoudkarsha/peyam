import { useEffect, useRef, useState, type RefObject } from "react";
import { useStore } from "@/shared/live/external-store";
import { goOnWithNewLink, noteStart } from "@/shared/media/expired-link";
import { playing, speed } from "./playback";

function silence(audio: HTMLAudioElement | null): void {
  audio?.pause();
  audio?.removeAttribute("src");
}

function makeAudio(
  url: string,
  on: {
    setCurrent: (seconds: number) => void;
    setDuration: (seconds: number) => void;
    setFailed: (hasFailed: boolean) => void;
  },
): HTMLAudioElement {
  const made = new Audio(url);
  made.playbackRate = speed.get();
  made.onloadedmetadata = () => {
    noteStart(made);
    if (Number.isFinite(made.duration)) on.setDuration(made.duration);
  };
  made.ontimeupdate = () => {
    on.setCurrent(made.currentTime);
  };
  made.onended = () => {
    made.currentTime = 0;
    on.setCurrent(0);
    playing.set(undefined);
  };
  made.onerror = () => {
    if (goOnWithNewLink(made)) return;
    on.setFailed(true);
    playing.set(undefined);
  };
  return made;
}

/** Once the player is gone, it is silent. */
function useSilencedAtEnd(
  audio: RefObject<HTMLAudioElement | null>,
  id: string,
) {
  useEffect(
    () => () => {
      silence(audio.current);
      if (playing.get() === id) playing.set(undefined);
    },
    [audio, id],
  );
}

function toggleOf(
  id: string,
  isPlaying: boolean,
  element: () => HTMLAudioElement,
): void {
  if (isPlaying) {
    element().pause();
    playing.set(undefined);
    return;
  }
  playing.set(id);
  void element()
    .play()
    .catch(() => {
      playing.set(undefined);
    });
}

/** One `<audio>` that is made at the first press. Starting it pauses every other player. */
export function usePlayer(id: string, url: string, knownDuration: number) {
  const isPlaying = useStore(playing) === id;
  const rate = useStore(speed);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [current, setCurrent] = useState(0);
  const [ownDuration, setOwnDuration] = useState(0);
  const [hasFailed, setFailed] = useState(false);
  const duration = knownDuration || ownDuration;

  useEffect(() => {
    if (!isPlaying) audio.current?.pause();
  }, [isPlaying]);
  useEffect(() => {
    if (audio.current) audio.current.playbackRate = rate;
  }, [rate]);
  useSilencedAtEnd(audio, id);

  const element = (): HTMLAudioElement => {
    if (audio.current) return audio.current;
    const made = makeAudio(url, {
      setCurrent,
      setDuration: setOwnDuration,
      setFailed,
    });
    audio.current = made;
    return made;
  };

  const toggle = () => {
    toggleOf(id, isPlaying, element);
  };
  const seek = (ratio: number) => {
    if (duration === 0) return;
    element().currentTime = ratio * duration;
    setCurrent(ratio * duration);
  };

  return { isPlaying, current, duration, hasFailed, rate, toggle, seek };
}
