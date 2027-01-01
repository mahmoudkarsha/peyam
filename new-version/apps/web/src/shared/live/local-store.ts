// The offline copy and the messages that wait: one IndexedDB store of keys and values, for one person. Where the browser has
// none, memory takes its place. Nothing of it is ever logged.

const DATABASE = "chat";
const STORE = "entries";
const OWNER = "owner";

const memory = new Map<string, unknown>();
let database: Promise<IDBDatabase | undefined> | undefined;
/** Where the entries of the organization go. None before somebody is known, and after a wipe. */
let scope: string | undefined;

function open(): Promise<IDBDatabase | undefined> {
  database ??= new Promise((resolve) => {
    if (!("indexedDB" in globalThis)) {
      resolve(undefined);
      return;
    }
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {
      resolve(request.result);
    };
    // A private window or a full disk: the app goes on without a copy.
    request.onerror = () => {
      resolve(undefined);
    };
  });
  return database;
}

/** One request in a transaction of its own; `undefined` when the browser can't. */
async function run<Result>(
  mode: IDBTransactionMode,
  request: (store: IDBObjectStore) => IDBRequest<Result>,
): Promise<{ result: Result } | undefined> {
  const db = await open();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE, mode);
      const made = request(transaction.objectStore(STORE));
      transaction.oncomplete = () => {
        resolve({ result: made.result });
      };
      transaction.onerror = transaction.onabort = () => {
        resolve(undefined);
      };
    } catch {
      resolve(undefined);
    }
  });
}

async function write(key: string, value: unknown): Promise<void> {
  const saved = await run("readwrite", (store) => store.put(value, key));
  if (saved) memory.delete(key);
  else memory.set(key, value);
}

async function read(key: string): Promise<unknown> {
  if (memory.has(key)) return memory.get(key);
  const found = await run("readonly", (store) => store.get(key));
  return found?.result;
}

async function erase(key: string): Promise<void> {
  memory.delete(key);
  await run("readwrite", (store) => store.delete(key));
}

async function clearAll(): Promise<void> {
  memory.clear();
  await run("readwrite", (store) => store.clear());
}

/** One writer after the other, so that a wipe is never overtaken by a write from before it. */
let queue: Promise<unknown> = Promise.resolve();

function inTurn<Result>(work: () => Promise<Result>): Promise<Result> {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
}

/** The offline store of the signed-in person in one organization. Without one, nothing is read or written. */
export const localStore = {
  /**
   * Opens the store for this person and organization. What another person left is deleted first.
   *
   * @returns When it can be used.
   */
  use(userId: string, organizationId: string): Promise<void> {
    scope = `${organizationId}/`;
    return inTurn(async () => {
      const owner = await read(OWNER);
      if (owner !== undefined && owner !== userId) await clearAll();
      await write(OWNER, userId);
    });
  },
  /** Deletes everything when it belongs to somebody else. */
  claim(userId: string): Promise<void> {
    return inTurn(async () => {
      const owner = await read(OWNER);
      if (owner !== undefined && owner !== userId) await clearAll();
    });
  },
  /** Deletes everything, and takes nothing more until `use`. */
  wipe(): Promise<void> {
    scope = undefined;
    return inTurn(clearAll);
  },
  get<Value>(key: string): Promise<Value | undefined> {
    const prefix = scope;
    if (prefix === undefined) return Promise.resolve(undefined);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- what is read is what this app wrote under the key
    return inTurn(async () => (await read(prefix + key)) as Value | undefined);
  },
  set(key: string, value: unknown): Promise<void> {
    const prefix = scope;
    if (prefix === undefined) return Promise.resolve();
    return inTurn(() => write(prefix + key, value));
  },
  delete(key: string): Promise<void> {
    const prefix = scope;
    if (prefix === undefined) return Promise.resolve();
    return inTurn(() => erase(prefix + key));
  },
  /** Every value whose key begins so. */
  list<Value>(begin: string): Promise<Value[]> {
    const prefix = scope;
    if (prefix === undefined) return Promise.resolve([]);
    return inTurn(async () => {
      const first = prefix + begin;
      const stored = await run("readonly", (store) =>
        store.getAll(IDBKeyRange.bound(first, `${first}\u{FFFF}`)),
      );
      const kept = [...memory.keys()]
        .filter((key) => key.startsWith(first))
        .map((key) => memory.get(key));
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- what is read is what this app wrote under the keys
      return [...((stored?.result ?? []) as unknown[]), ...kept] as Value[];
    });
  },
};
