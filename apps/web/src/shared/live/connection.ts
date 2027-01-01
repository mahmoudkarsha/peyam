import { io, type Socket } from "socket.io-client";
import { ApiError, createLiveTicket, type LiveTicket } from "@/shared/http";
import type { ClientMessages, EndReason, Reply, ServerEvent } from "./messages";
import { LiveRefusal } from "./refusal";

/**
 * `offline`: lost, and connecting again by itself. `ended`: the server said why, and it stays closed. `refused`: the server
 * doesn't take this login, and trying again wouldn't help.
 */
export type LiveState =
  | { status: "connecting" | "online" | "offline" }
  | { status: "ended"; reason: EndReason }
  /** `isSaid`: whoever asked says it already, so nothing else has to. */
  | { status: "refused"; code: string; isSaid?: boolean };

/** What the connection tells. */
export interface LiveListener {
  onState: (state: LiveState) => void;
  onEvent: (event: ServerEvent) => void;
}

/** One live connection, which connects again by itself (ADR 0004). */
export interface LiveConnection {
  send: <Type extends keyof ClientMessages>(
    type: Type,
    body: ClientMessages[Type]["body"],
  ) => Promise<ClientMessages[Type]["reply"]>;
  isOnline: () => boolean;
  /** Connects again at once, also after an end that isn't tried again by itself. */
  retry: () => void;
  stop: () => void;
}

const ANSWER_WITHIN_MS = 10_000;
const LONGEST_WAIT_MS = 30_000;

/** The reasons after which the app begins again by itself. */
const COMES_BACK: ReadonlySet<EndReason> = new Set([
  "SERVER_STOPPING",
  "ORGANIZATION_CHANGED",
]);

/** How long to wait before the next try: 1, 2, 4 and so on up to 30 seconds, plus a random part. */
export function waitBefore(attempt: number, random = Math.random()): number {
  return Math.min(LONGEST_WAIT_MS, 1_000 * 2 ** attempt) + random * 1_000;
}

class Connection implements LiveConnection {
  readonly #listener: LiveListener;
  readonly #online = () => {
    if (this.#timer !== undefined) this.retry();
  };
  #socket: Socket | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #attempt = 0;
  /** Counts every new try and the stop, so that an older one that is still on its way does nothing. */
  #generation = 0;
  #ready = false;
  #reason: EndReason | undefined;

  constructor(listener: LiveListener) {
    this.#listener = listener;
    window.addEventListener("online", this.#online);
    void this.#open();
  }

  send<Type extends keyof ClientMessages>(
    type: Type,
    body: ClientMessages[Type]["body"],
  ): Promise<ClientMessages[Type]["reply"]> {
    const socket = this.#socket;
    if (!socket || !this.#ready)
      return Promise.reject(new LiveRefusal("NO_CONNECTION"));
    return new Promise((resolve, reject) => {
      socket
        .timeout(ANSWER_WITHIN_MS)
        .emit(type, body, (late: Error | null, reply: Reply<Type>) => {
          if (late) reject(new LiveRefusal("NO_CONNECTION"));
          else if (reply.ok) resolve(reply);
          else reject(new LiveRefusal(reply.problem?.code ?? "INTERNAL_ERROR"));
        });
    });
  }

  isOnline(): boolean {
    return this.#ready;
  }

  retry(): void {
    this.#close();
    this.#attempt = 0;
    void this.#open();
  }

  stop(): void {
    window.removeEventListener("online", this.#online);
    this.#close();
  }

  #close(): void {
    this.#generation += 1;
    clearTimeout(this.#timer);
    this.#timer = undefined;
    this.#ready = false;
    this.#socket?.removeAllListeners();
    this.#socket?.offAny();
    this.#socket?.disconnect();
    this.#socket = undefined;
  }

  /** A new ticket for every connection: one works only once. */
  async #open(): Promise<void> {
    const generation = this.#generation;
    this.#listener.onState({ status: "connecting" });
    try {
      const ticket = await createLiveTicket();
      if (generation === this.#generation) this.#connect(ticket);
    } catch (error) {
      if (generation !== this.#generation) return;
      if (error instanceof ApiError && isFinal(error))
        this.#listener.onState({ status: "refused", code: error.code });
      else this.#again();
    }
  }

  #connect({ url, ticket }: LiveTicket): void {
    this.#reason = undefined;
    const socket = io(url, {
      path: "/v1/live",
      auth: { ticket },
      reconnection: false,
      // The gateway may keep a browser without WebSockets at one server with a cookie.
      withCredentials: true,
    });
    this.#socket = socket;
    socket.onAny((type: string, body: unknown) => {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the contract says what each event carries
      this.#take({ type, body } as ServerEvent);
    });
    socket.on("disconnect", () => {
      this.#lost();
    });
    socket.on(
      "connect_error",
      (error: Error & { data?: { code?: string } }) => {
        this.#refused(error.data?.code);
      },
    );
  }

  #take(event: ServerEvent): void {
    if (event.type === "ENDED") this.#reason = event.body.reason;
    if (event.type === "READY") {
      this.#ready = true;
      this.#attempt = 0;
      this.#listener.onState({ status: "online" });
    }
    this.#listener.onEvent(event);
  }

  #lost(): void {
    const reason = this.#reason;
    if (reason === undefined || COMES_BACK.has(reason)) {
      this.#again();
      if (reason !== undefined)
        this.#listener.onState({ status: "ended", reason });
      return;
    }
    this.#close();
    this.#listener.onState({ status: "ended", reason });
  }

  #refused(code: string | undefined): void {
    if (
      code === "ORGANIZATION_SUSPENDED" ||
      code === "SECOND_STEP_REQUIRED" ||
      code === "LIVE_ORIGIN_NOT_ALLOWED"
    ) {
      this.#close();
      this.#listener.onState({ status: "refused", code });
    } else this.#again();
  }

  #again(): void {
    this.#close();
    this.#listener.onState({ status: "offline" });
    const wait = waitBefore(this.#attempt);
    this.#attempt += 1;
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      void this.#open();
    }, wait);
  }
}

/** A "no" that waiting doesn't change. */
function isFinal(error: ApiError): boolean {
  return error.status === 401 || error.status === 403;
}

/** Connects, and stays connected until `stop`. */
export function openLiveConnection(listener: LiveListener): LiveConnection {
  return new Connection(listener);
}
