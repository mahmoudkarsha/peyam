import { useEffect, useRef } from "react";
import { onLiveEvent } from "@/shared/live/live";
import type { ServerEvent } from "@/shared/live/messages";

/** Hears every message of the server while the component is there. */
export function useLiveEvent(react: (event: ServerEvent) => void): void {
  const latest = useRef(react);
  useEffect(() => {
    latest.current = react;
  });
  useEffect(
    () =>
      onLiveEvent((event) => {
        latest.current(event);
      }),
    [],
  );
}
