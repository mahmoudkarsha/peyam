import {
  onPageMessage,
  onPush,
} from "../../src/features/notifications/worker/push-events";
import type { PageMessage } from "../../src/features/notifications/domain/notice";
import { aBrowser } from "./push";
import { me } from "./world";

/** A notification on the screen. */
export interface Shown {
  title: string;
  body: string;
  tag: string;
  data: unknown;
  requireInteraction: boolean;
}

/**
 * A browser whose page talks to the real code of the service worker. What is on the screen is in `shown`: as in a browser, one
 * with the same tag takes the place of the one before.
 *
 * @param wants - Whether the signed-in person has turned notifications on here.
 */
export async function withNotices({
  permission = "granted",
  wants = true,
}: { permission?: NotificationPermission; wants?: boolean } = {}) {
  const browser = aBrowser(permission);
  const shown = new Map<string, Shown>();
  const pops: string[] = [];
  const windows = [{ focused: false }];
  const { registration } = browser;
  const board = {
    showNotification: (title: string, options: Omit<Shown, "title">) => {
      shown.set(options.tag, { title, ...options });
      pops.push(title);
      return Promise.resolve();
    },
    getNotifications: ({ tag }: { tag?: string } = {}) =>
      Promise.resolve(
        [...shown.values()]
          .filter((one) => tag === undefined || one.tag === tag)
          .map((one) => ({ ...one, close: () => shown.delete(one.tag) })),
      ),
  };
  const scope = {
    registration: Object.assign(registration, board),
    clients: { matchAll: () => Promise.resolve(windows) },
  } as unknown as ServiceWorkerGlobalScope;
  const told: PageMessage[] = [];
  Object.assign(registration, {
    active: {
      postMessage: (message: PageMessage) => {
        told.push(message);
        // The worker has a thread of its own, which may have to start first.
        setTimeout(() => void onPageMessage(scope, message), 0);
      },
    },
  });
  if (wants) {
    await browser.pushManager.subscribe();
    localStorage.setItem(
      "push",
      JSON.stringify({ userId: me().user.id, id: "one" }),
    );
  }
  return {
    shown: () => [...shown.values()],
    /** How often something was put on the screen, also in the place of another. */
    pops,
    windows,
    /** What the page told the worker. */
    told,
    /** The browser forgets the subscription, as at the end of a login. */
    unsubscribe: async () => {
      const subscription =
        (await browser.pushManager.getSubscription()) as PushSubscription | null;
      await subscription?.unsubscribe();
    },
    /** Everything that the page told so far is done. */
    settled: async () => {
      // The page asks the browser a few things before it tells the worker.
      await new Promise((resolve) => setTimeout(resolve, 50));
      await onPageMessage(scope, undefined);
    },
    /** A push of the server arrives. */
    push: (data: object, text: object) =>
      onPush(scope, {
        json: () => ({ ...text, data }),
      } as unknown as PushMessageData),
  };
}

/** Whether the page can be seen: it can't when another tab is in front of it, or when the window is small. */
export function pageIs(visibilityState: DocumentVisibilityState): void {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: visibilityState,
  });
}

/** As jsdom has it again. */
export function pageIsItself(): void {
  Reflect.deleteProperty(document, "visibilityState");
}
