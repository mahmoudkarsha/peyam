import * as React from "react";

/** Below this width in pixels the layout is the one of a phone. */
const MOBILE_BREAKPOINT = 768;

const query = () =>
  window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);

function subscribe(onChange: () => void): () => void {
  const media = query();
  media.addEventListener("change", onChange);
  return () => {
    media.removeEventListener("change", onChange);
  };
}

/**
 * Whether the window is as narrow as a phone.
 *
 * @returns `true` on a narrow window, and follows when it is resized.
 */
export function useIsMobile(): boolean {
  return React.useSyncExternalStore(
    subscribe,
    () => query().matches,
    () => false,
  );
}
