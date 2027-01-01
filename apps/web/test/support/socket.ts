// A stand-in for `socket.io-client`: the test plays the server.

type Listener = (...values: unknown[]) => void;

export class FakeSocket {
  readonly listeners = new Map<string, Listener>();
  any: ((type: string, body: unknown) => void) | undefined;
  readonly emitted: [string, unknown][] = [];
  isClosed = false;
  /** What the server answers to a message of the app. */
  answer: (type: string, body: unknown) => unknown = () => ({ ok: true });

  constructor(
    readonly url: string,
    readonly options: { auth: { ticket: string }; path: string },
  ) {}

  on(name: string, listener: Listener) {
    this.listeners.set(name, listener);
  }
  onAny(listener: (type: string, body: unknown) => void) {
    this.any = listener;
  }
  offAny() {
    this.any = undefined;
  }
  removeAllListeners() {
    this.listeners.clear();
  }
  disconnect() {
    this.isClosed = true;
  }
  timeout() {
    return {
      emit: (
        type: string,
        body: unknown,
        done: (late: Error | null, reply: unknown) => void,
      ) => {
        this.emitted.push([type, body]);
        queueMicrotask(() => {
          done(null, this.answer(type, body));
        });
      },
    };
  }

  /** The server sends a message. */
  receive(type: string, body: unknown = {}) {
    this.any?.(type, body);
  }
  /** The connection breaks. */
  drop() {
    this.listeners.get("disconnect")?.();
  }
}

export const sockets: FakeSocket[] = [];

export function io(url: string, options: FakeSocket["options"]): FakeSocket {
  const socket = new FakeSocket(url, options);
  sockets.push(socket);
  return socket;
}
