import { isPushOn, isPushSupported } from "@/shared/push/subscription";
import type { PageMessage, PushPayload } from "../domain/notice";

// Notifications of an open page. The worker shows them: only it knows whether another window of the app is in front.

/** The worker, when this person wants notifications in this browser. */
async function workerOf(userId: string): Promise<ServiceWorker | undefined> {
  if (!isPushSupported() || !(await isPushOn(userId))) return undefined;
  const registration = await navigator.serviceWorker.getRegistration();
  return registration?.active ?? undefined;
}

const tell = (worker: ServiceWorker | undefined, message: PageMessage) => {
  worker?.postMessage(message);
};

/** Shows some news as a push would. Never fails: the page shows the news too. */
export async function showNotice(
  userId: string,
  payload: PushPayload,
): Promise<void> {
  const worker = await workerOf(userId).catch(() => undefined);
  tell(worker, { type: "NOTICE", payload });
}

/**
 * Shows that it rings.
 *
 * @returns Takes it away. It works at once, also while the page closes.
 */
export function showRinging(
  userId: string,
  call: PushPayload & { callId: string },
): () => void {
  let isOver = false;
  let worker: ServiceWorker | undefined;
  const begin = async () => {
    const found = await workerOf(userId);
    if (isOver) return;
    worker = found;
    tell(worker, {
      type: "NOTICE",
      payload: { ...call, type: "CALL_RINGING" },
    });
  };
  void begin().catch(() => undefined);
  return () => {
    isOver = true;
    tell(worker, {
      type: "NOTICE",
      payload: { type: "CALL_ENDED", callId: call.callId },
    });
  };
}

/** Takes away what is shown of conversations that the person has read, here or on another device. */
export async function forgetRead(
  userId: string,
  conversationIds: readonly string[],
): Promise<void> {
  const worker = await workerOf(userId).catch(() => undefined);
  tell(worker, { type: "CONVERSATIONS_READ", conversationIds });
}
