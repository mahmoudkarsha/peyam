import { useEffect, useRef, type RefObject } from "react";

const TYPING = "input, textarea, select, [contenteditable]";

/**
 * Takes the focus to something that appears by itself, and gives it back afterwards. It never goes to a button: who is
 * just pressing Enter or the space bar would answer the call with it. Who is typing keeps the focus.
 *
 * @returns For the element that appears, which needs `tabIndex={-1}`.
 */
export function useBorrowedFocus<Kind extends HTMLElement>({
  isPolite,
}: {
  isPolite: boolean;
}): RefObject<Kind | null> {
  const element = useRef<Kind>(null);
  useEffect(() => {
    const before = document.activeElement;
    const isTyping = before?.matches(TYPING) ?? false;
    const shown = element.current;
    if (!isPolite || !isTyping) shown?.focus({ preventScroll: true });
    return () => {
      const now = document.activeElement;
      const isFree = now === null || now === document.body;
      if (
        (isFree || shown?.contains(now)) &&
        before instanceof HTMLElement &&
        before.isConnected
      )
        // After React has taken the element away.
        queueMicrotask(() => {
          before.focus({ preventScroll: true });
        });
    };
  }, [isPolite]);

  // F6 goes to what floats over a page, as in the messages that come up.
  useEffect(() => {
    const go = (event: KeyboardEvent) => {
      if (
        event.key !== "F6" ||
        element.current?.contains(document.activeElement)
      )
        return;
      event.preventDefault();
      element.current?.focus();
    };
    window.addEventListener("keydown", go);
    return () => {
      window.removeEventListener("keydown", go);
    };
  }, []);
  return element;
}
