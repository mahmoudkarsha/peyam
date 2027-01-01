import { vi } from "vitest";

// A stand-in for what a browser has for notifications: jsdom has none of it.

/** A browser that can get notifications. Returns what the app did with it. */
export function aBrowser(permission: NotificationPermission = "default") {
  const shown = { close: vi.fn() };
  let subscription: object | null = null;
  const pushManager = {
    getSubscription: vi.fn(() => Promise.resolve(subscription)),
    subscribe: vi.fn(() => {
      subscription = {
        options: {},
        unsubscribe: vi.fn(() => {
          subscription = null;
          return Promise.resolve(true);
        }),
        toJSON: () => ({
          endpoint: "https://push.test/one",
          keys: { p256dh: "p", auth: "a" },
        }),
      };
      return Promise.resolve(subscription);
    }),
  };
  const registration = {
    pushManager,
    getNotifications: vi.fn(() => Promise.resolve([shown])),
  };
  const serviceWorker = Object.assign(new EventTarget(), {
    register: vi.fn(() => Promise.resolve(registration)),
    getRegistration: vi.fn(() => Promise.resolve(registration)),
    ready: Promise.resolve(registration),
  });
  const notification = {
    permission,
    requestPermission: vi.fn(() => {
      notification.permission = "granted";
      return Promise.resolve("granted");
    }),
  };
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: serviceWorker,
  });
  vi.stubGlobal("PushManager", Object);
  vi.stubGlobal("Notification", notification);
  return { pushManager, serviceWorker, notification, registration, shown };
}

/** jsdom's own browser again. */
export function noBrowser() {
  Reflect.deleteProperty(navigator, "serviceWorker");
  vi.unstubAllGlobals();
}
