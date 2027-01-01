import { toLanguage } from "@newstarters/talk-ui/i18n/languages";
import { notifications as ar } from "@/locales/ar.json";
import { notifications as en } from "@/locales/en.json";
import { notifications as ku } from "@/locales/ku.json";
import { notifications as tr } from "@/locales/tr.json";
import {
  SETTINGS_ADDRESS,
  SETTINGS_CACHE,
  type WorkerSettings,
} from "@/shared/push/worker-settings";
import {
  actionOf,
  addressOf,
  conversationTag,
  payloadOf,
  type PageMessage,
  type PushMessage,
  type PushPayload,
  type Target,
} from "../domain/notice";

// What the service worker does with a notification.

const TEXTS = { ar: ar.push, en: en.push, ku: ku.push, tr: tr.push };

/** The message that tells an open page where a click leads. */
export const OPEN_TARGET = "OPEN_TARGET";

async function settings(): Promise<Partial<WorkerSettings>> {
  try {
    const cache = await caches.open(SETTINGS_CACHE);
    const kept = await cache.match(SETTINGS_ADDRESS);
    return kept ? ((await kept.json()) as WorkerSettings) : {};
  } catch {
    return {};
  }
}

function read(data: PushMessageData | null): PushPayload {
  try {
    return payloadOf((data?.json() ?? {}) as PushMessage);
  } catch {
    return {};
  }
}

let last: Promise<void> = Promise.resolve();

/** One after the other, so that the end of a call or of a login never overtakes the notification that it takes away. */
function inTurn(work: () => Promise<void>): Promise<void> {
  const mine = last.then(work, work);
  last = mine.catch(() => undefined);
  return mine;
}

/** Shows a notification, unless a window of the app is in front: it shows the news itself. */
export function onPush(
  scope: ServiceWorkerGlobalScope,
  data: PushMessageData | null,
): Promise<void> {
  return inTurn(() => follow(scope, read(data)));
}

/**
 * What an open page asks for. The server sends no push to somebody who is connected, so a page behind other windows hands
 * its news over, and they look and behave like a push.
 */
export function onPageMessage(
  scope: ServiceWorkerGlobalScope,
  message: PageMessage | undefined,
): Promise<void> {
  return inTurn(async () => {
    if (message?.type === "CONVERSATIONS_READ") {
      const read = new Set(message.conversationIds.map(conversationTag));
      for (const shown of await scope.registration.getNotifications())
        if (read.has(shown.tag)) shown.close();
    }
    if (message?.type !== "NOTICE") return;
    // Gone since the page asked: the person signed out or turned notifications off.
    if (!(await scope.registration.pushManager.getSubscription())) return;
    await follow(scope, message.payload);
  });
}

async function follow(
  scope: ServiceWorkerGlobalScope,
  payload: PushPayload,
): Promise<void> {
  const { language: kept, platformName = "" } = await settings();
  const language = toLanguage(kept);
  const action = actionOf(payload, TEXTS[language], platformName);
  const { registration, clients } = scope;
  if ("close" in action) {
    for (const shown of await registration.getNotifications({
      tag: action.close,
    }))
      shown.close();
    return;
  }
  const windows = await clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  if (windows.some(({ focused }) => focused)) return;
  const { title, body, tag, isUrgent, target } = action.show;
  await registration.showNotification(title, {
    body,
    tag,
    data: target,
    lang: language,
    // A name and a text keep their own direction.
    dir: "auto",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    requireInteraction: isUrgent,
  });
}

/** Brings a window of the app to the front and sends it there, without loading it anew: a call may run in it. */
export async function onClick(
  scope: ServiceWorkerGlobalScope,
  notification: Notification,
): Promise<void> {
  notification.close();
  const target = (notification.data ?? { path: "/chats" }) as Target;
  const windows = await scope.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  const open = windows.find(({ focused }) => focused) ?? windows[0];
  if (!open) {
    await scope.clients.openWindow(addressOf(target));
    return;
  }
  open.postMessage({ type: OPEN_TARGET, target });
  await open.focus();
}

/** The browser replaced the subscription: the new one goes to the server at once, as nothing would arrive until a visit. */
export async function onSubscriptionChange(
  scope: ServiceWorkerGlobalScope,
  old: PushSubscription | null,
): Promise<void> {
  const { apiUrl } = await settings();
  if (apiUrl === undefined || !old) return;
  const renewed = await scope.registration.pushManager.subscribe(old.options);
  const { endpoint, keys } = renewed.toJSON();
  // Without the login cookie or a connection it fails; the app tells the server again at its next start.
  await fetch(new URL("/v1/push-subscriptions", apiUrl), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint, keys }),
  });
}
