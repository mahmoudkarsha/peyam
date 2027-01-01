import {
  createPushSubscription,
  deletePushSubscription,
  getPushSettings,
} from "@/shared/http";

// The subscription of this browser. The server ties it to one login; the browser would keep it for ever, so this keeps
// whose it is.

const STORED = "push";
const WORKER = "/sw.js";

/** Whose subscription this browser has. Without `id` the person wants one, and it is made at their next login. */
interface Kept {
  userId: string;
  id?: string;
}

/** Whether this browser can get notifications at all. */
export function isPushSupported(): boolean {
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** Makes the worker that shows notifications and keeps the app's own files, when it isn't there yet. */
export function registerWorker(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.register(WORKER);
}

function kept(): Kept | undefined {
  try {
    const value = localStorage.getItem(STORED);
    return value === null ? undefined : (JSON.parse(value) as Kept);
  } catch {
    return undefined; // the browser blocks storage
  }
}

function keep(value: Kept | undefined): void {
  try {
    if (value === undefined) localStorage.removeItem(STORED);
    else localStorage.setItem(STORED, JSON.stringify(value));
  } catch {
    // The browser blocks storage: the switch then shows "off" at the next visit.
  }
}

async function current(): Promise<PushSubscription | undefined> {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? undefined;
}

/** The server's public key, from base64url to bytes. */
function bytesOf(key: string): Uint8Array<ArrayBuffer> {
  const text = atob(key.replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = new Uint8Array(new ArrayBuffer(text.length));
  for (let index = 0; index < text.length; index++)
    bytes[index] = text.codePointAt(index) ?? 0;
  return bytes;
}

/** Whether the subscription was made with this key of the server. One that can't tell counts as made with it. */
function isOfKey(subscription: PushSubscription, key: Uint8Array): boolean {
  const used = subscription.options?.applicationServerKey;
  if (!used) return true;
  const bytes = new Uint8Array(used);
  return (
    bytes.length === key.length && bytes.every((byte, at) => byte === key[at])
  );
}

async function subscribeBrowser(publicKey: string): Promise<PushSubscription> {
  await registerWorker();
  const { pushManager } = await navigator.serviceWorker.ready;
  const key = bytesOf(publicKey);
  const before = await pushManager.getSubscription();
  if (before && isOfKey(before, key)) return before;
  await before?.unsubscribe();
  return pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  });
}

/** Tells the server about this browser. The same one again changes nothing; a changed one takes the old one's place. */
async function save(userId: string, publicKey: string): Promise<void> {
  const before = kept();
  const { endpoint, keys } = (await subscribeBrowser(publicKey)).toJSON();
  const { id } = await createPushSubscription({
    endpoint: endpoint ?? "",
    keys: { p256dh: keys?.["p256dh"] ?? "", auth: keys?.["auth"] ?? "" },
  });
  keep({ userId, id });
  if (before?.id !== undefined && before.id !== id)
    await deletePushSubscription(before.id).catch(() => {});
}

/** Takes the notifications that still stand on the screen away: they show what somebody wrote. */
async function clearShown(): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration();
  for (const shown of (await registration?.getNotifications()) ?? [])
    shown.close();
}

async function dropBrowser(): Promise<void> {
  await (await current())?.unsubscribe();
  await clearShown();
}

/** Whether this browser gets the notifications of this person. */
export async function isPushOn(userId: string): Promise<boolean> {
  const value = kept();
  if (value?.userId !== userId || value.id === undefined) return false;
  if (Notification.permission !== "granted") return false;
  return (await current()) !== undefined;
}

/**
 * Asks the browser for its permission, and subscribes. Only for a button that the person pressed.
 *
 * @returns What the person answered the browser.
 */
export async function turnPushOn(
  userId: string,
  publicKey: string,
): Promise<NotificationPermission> {
  const answer = await Notification.requestPermission();
  if (answer === "granted") await save(userId, publicKey);
  return answer;
}

/** Stops the notifications: by the switch, and before a logout while the server still knows who asks. Never fails. */
export async function turnPushOff(): Promise<void> {
  if (!isPushSupported()) return;
  const id = kept()?.id;
  keep(undefined);
  // The browser stops also when the server can't be reached: the push service then tells it that we are gone.
  if (id !== undefined) await deletePushSubscription(id).catch(() => {});
  await dropBrowser().catch(() => {});
}

/** The login ended without a logout here: the browser stops, and remembers that this person wants notifications. */
export async function pausePush(): Promise<void> {
  if (!isPushSupported()) return;
  const value = kept();
  if (value) keep({ userId: value.userId });
  await dropBrowser().catch(() => {});
}

/**
 * The login goes on as a new one, as after a change of the password or the second step: the server ties the subscription to
 * it again. Never fails: the next start of the app tells the server too.
 */
export async function movePush(): Promise<void> {
  const value = kept();
  if (value) await followPush(value.userId).catch(() => {});
}

/**
 * At each start of the app with somebody signed in: tells the server again about this browser, whose subscription may have
 * changed, and stops what belongs to somebody else.
 */
export async function followPush(userId: string): Promise<void> {
  if (!isPushSupported()) return;
  const value = kept();
  if (value?.userId !== userId) {
    keep(undefined);
    await dropBrowser();
    return;
  }
  if (Notification.permission !== "granted") {
    await turnPushOff();
    return;
  }
  const { webPushEnabled, webPushPublicKey } = await getPushSettings();
  if (webPushEnabled && webPushPublicKey !== undefined)
    await save(userId, webPushPublicKey);
}
