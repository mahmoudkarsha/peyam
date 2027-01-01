import { useEffect, useRef, useState } from "react";
import { askForLink } from "../data/recording-queries";
import { isExpired, type RecordingLink } from "../domain/link";

/** The state of a player. */
export interface Player {
  /** Missing while it is asked for. */
  url: string | undefined;
  /** Why there is none. */
  error: unknown;
  isBroken: boolean;
  /** For the element: it couldn't go on. */
  onError: (element: HTMLMediaElement) => void;
  /** For the element: it has the file, and goes on where it stopped. */
  onLoaded: (element: HTMLMediaElement) => void;
}

/**
 * Asks for a link when the player opens, and for a new one when it ended in the middle. The link lives here only, and is
 * gone with the player.
 */
export function usePlayer(recordingId: string): Player {
  const [link, setLink] = useState<RecordingLink>();
  const [error, setError] = useState<unknown>();
  const [isBroken, setBroken] = useState(false);
  const goOnAt = useRef(0);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let isOver = false;
    askForLink(recordingId, "PLAY").then(
      (given) => {
        if (!isOver) setLink(given);
      },
      (reason: unknown) => {
        if (!isOver) setError(reason);
      },
    );
    return () => {
      isOver = true;
    };
  }, [recordingId, round]);

  return {
    url: link?.url,
    error,
    isBroken,
    onError(element) {
      if (!link || !isExpired(link)) {
        setBroken(true);
        return;
      }
      goOnAt.current = element.currentTime;
      setLink(undefined);
      setRound((before) => before + 1);
    },
    onLoaded(element) {
      if (goOnAt.current === 0) return;
      element.currentTime = goOnAt.current;
      goOnAt.current = 0;
    },
  };
}
