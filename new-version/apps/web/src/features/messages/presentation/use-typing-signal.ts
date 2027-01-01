import { useCallback, useEffect, useRef } from "react";
import { sendTyping } from "../data/message-actions";

/** Say again after this long that the person still writes. */
const AGAIN_MS = 3_000;
/** Without a key for this long, they stopped. */
const IDLE_MS = 4_000;

/** Tells the others that the person writes, at most every 3 seconds, and when they stop. */
export function useTypingSignal(conversationId: string) {
  const said = useRef<number>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    if (said.current !== undefined) sendTyping(conversationId, false);
    said.current = undefined;
  }, [conversationId]);

  const writes = useCallback(() => {
    const now = Date.now();
    if (said.current === undefined || now - said.current > AGAIN_MS) {
      said.current = now;
      sendTyping(conversationId, true);
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(stop, IDLE_MS);
  }, [conversationId, stop]);

  useEffect(() => stop, [stop]);
  return { writes, stop };
}
