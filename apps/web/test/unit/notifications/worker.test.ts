import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  onClick,
  onPush,
  onSubscriptionChange,
} from "../../../src/features/notifications/worker/push-events";
import {
  answerFor,
  dropOldShells,
  keepShell,
} from "../../../src/features/notifications/worker/shell";
import { tellWorker } from "../../../src/shared/push/worker-settings";

const ORIGIN = "https://app.test";
const SHELL = { version: "2", files: ["/index.html", "/assets/a.js"] };

const keyOf = (request: Request | string) =>
  typeof request === "string" ? request : new URL(request.url).pathname;

/** The cache storage of a browser, in memory. */
function aCacheStorage() {
  const stores = new Map<string, Map<string, Response>>();
  const storage = {
    open: (name: string) => {
      const store = stores.get(name) ?? new Map<string, Response>();
      stores.set(name, store);
      return Promise.resolve({
        addAll: (requests: Request[]) => {
          for (const request of requests)
            store.set(keyOf(request), new Response(keyOf(request)));
          return Promise.resolve();
        },
        put: (key: string, answer: Response) => {
          store.set(key, answer);
          return Promise.resolve();
        },
        match: (key: string) => Promise.resolve(store.get(key)?.clone()),
      });
    },
    keys: () => Promise.resolve([...stores.keys()]),
    delete: (name: string) => Promise.resolve(stores.delete(name)),
  };
  return { stores, storage };
}

const request = (url: string, options: Partial<Request> = {}) =>
  ({ url, method: "GET", mode: "cors", ...options }) as Request;

let cacheStore: ReturnType<typeof aCacheStorage>;
const fetchMock = vi.fn();

beforeEach(() => {
  cacheStore = aCacheStorage();
  vi.stubGlobal("caches", cacheStore.storage);
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal(
    "Request",
    class {
      readonly url: string;
      constructor(path: string) {
        this.url = new URL(path, ORIGIN).href;
      }
    },
  );
  fetchMock.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the files that the worker keeps", () => {
  it("never include the API, another website or what isn't the app's", async () => {
    await keepShell(SHELL);
    for (const other of [
      request("https://api.test/v1/me"),
      request(`${ORIGIN}/v1/me`),
      request(`${ORIGIN}/assets/a.js`, { method: "POST" }),
    ])
      expect(answerFor(SHELL, other, ORIGIN)).toBeUndefined();
  });

  it("open the app without a connection, and never store a page", async () => {
    await keepShell(SHELL);
    const page = request(`${ORIGIN}/chats/1`, { mode: "navigate" });
    fetchMock.mockResolvedValueOnce(new Response("from the server"));
    const online = await answerFor(SHELL, page, ORIGIN);
    await expect(online?.text()).resolves.toBe("from the server");
    expect(cacheStore.stores.get("shell-2")?.has("/chats/1")).toBe(false);

    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    const offline = await answerFor(SHELL, page, ORIGIN);
    await expect(offline?.text()).resolves.toBe("/index.html");
  });

  it("take a file with a hash from the cache, and drop the old ones", async () => {
    await cacheStore.storage.open("shell-1");
    await cacheStore.storage.open("push-settings");
    await keepShell(SHELL);
    await dropOldShells(SHELL);
    expect([...cacheStore.stores.keys()]).toEqual(["push-settings", "shell-2"]);

    const file = await answerFor(
      SHELL,
      request(`${ORIGIN}/assets/a.js`),
      ORIGIN,
    );
    await expect(file?.text()).resolves.toBe("/assets/a.js");
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce(new Response("new"));
    const page = await answerFor(
      SHELL,
      request(`${ORIGIN}/index.html`),
      ORIGIN,
    );
    await expect(page?.text()).resolves.toBe("new");
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    const kept = await answerFor(
      SHELL,
      request(`${ORIGIN}/index.html`),
      ORIGIN,
    );
    await expect(kept?.text()).resolves.toBe("new");
  });
});

/** The parts of the worker's own world that it uses for notifications. */
function aWorker(windows: { focused: boolean }[] = []) {
  const shown = { close: vi.fn() };
  const opened = windows.map(({ focused }) => ({
    focused,
    focus: vi.fn(),
    postMessage: vi.fn(),
  }));
  const scope = {
    registration: {
      showNotification: vi.fn(),
      getNotifications: vi.fn(() => Promise.resolve([shown])),
      pushManager: {
        subscribe: vi.fn(() =>
          Promise.resolve({
            toJSON: () => ({ endpoint: "https://push.test/2", keys: {} }),
          }),
        ),
      },
    },
    clients: {
      matchAll: vi.fn(() => Promise.resolve(opened)),
      openWindow: vi.fn(),
    },
  };
  return {
    scope,
    opened,
    shown,
    worker: scope as unknown as ServiceWorkerGlobalScope,
  };
}

/** As the API sends it (`web-push.ts`): what happened is in `data`, beside what it wrote. */
const push = (data: object, shown: object = {}) =>
  ({
    json: () => ({ ...shown, tag: "any", data }),
  }) as unknown as PushMessageData;

describe("a push message", () => {
  it("shows what the API wrote, and leads to its conversation", async () => {
    const { worker, scope } = aWorker([{ focused: false }]);
    const data = {
      type: "MESSAGE_CREATED",
      organizationId: "o",
      conversationId: "c",
    };
    await onPush(worker, push(data, { title: "Dilan", body: "Silav" }));
    expect(scope.registration.showNotification).toHaveBeenCalledWith(
      "Dilan",
      expect.objectContaining({
        body: "Silav",
        tag: "conversation-c",
        data: { path: "/chats/c", organizationId: "o" },
      }),
    );
  });

  it("is shown in the person's language, with the platform's name", async () => {
    await tellWorker({
      language: "tr",
      platformName: "Acme",
      apiUrl: "https://api.test",
    });
    const { worker, scope } = aWorker([{ focused: false }]);
    await onPush(worker, push({ type: "CALL_STARTED", conversationId: "c" }));
    expect(scope.registration.showNotification).toHaveBeenCalledWith(
      "Acme",
      expect.objectContaining({
        body: "Bir arama başladı",
        lang: "tr",
        data: { path: "/chats/c" },
      }),
    );
  });

  it("isn't shown while a window of the app is in front", async () => {
    const { worker, scope } = aWorker([{ focused: true }]);
    await onPush(worker, push({ type: "MESSAGE_CREATED" }));
    expect(scope.registration.showNotification).not.toHaveBeenCalled();
  });

  it("takes away the notification of a call that ended, and survives nonsense", async () => {
    const { worker, scope, shown } = aWorker();
    await onPush(worker, push({ type: "CALL_ENDED", callId: "k" }));
    expect(shown.close).toHaveBeenCalled();
    await onPush(worker, {
      json: () => {
        throw new SyntaxError("no JSON");
      },
    } as unknown as PushMessageData);
    expect(scope.registration.showNotification).toHaveBeenCalledWith(
      "",
      expect.objectContaining({ body: "There is something new" }),
    );
  });

  it("opens a window for a click, or sends the open one there", async () => {
    const notification = {
      close: vi.fn(),
      data: { path: "/chats/c", organizationId: "o" },
    } as unknown as Notification;
    const closed = aWorker();
    await onClick(closed.worker, notification);
    expect(closed.scope.clients.openWindow).toHaveBeenCalledWith(
      "/chats/c?organization=o",
    );

    const open = aWorker([{ focused: false }]);
    await onClick(open.worker, notification);
    expect(open.opened[0]?.focus).toHaveBeenCalled();
    expect(open.opened[0]?.postMessage).toHaveBeenCalledWith({
      type: "OPEN_TARGET",
      target: notification.data as unknown,
    });
  });

  it("tells the server at once when the browser replaces the subscription", async () => {
    await tellWorker({
      language: "en",
      platformName: "Acme",
      apiUrl: "https://api.test",
    });
    fetchMock.mockResolvedValue(new Response("{}"));
    const { worker } = aWorker();
    await onSubscriptionChange(worker, {
      options: {},
    } as PushSubscription);
    expect(fetchMock).toHaveBeenCalledWith(
      new URL("https://api.test/v1/push-subscriptions"),
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
  });
});
