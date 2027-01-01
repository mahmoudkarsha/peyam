import { once } from "node:events";
import { io, type Socket } from "socket.io-client";
import { expect, vi } from "vitest";
import type { Member, Person } from "../people.js";
import { WEB } from "../requests.js";

/** Something takes its time on a busy computer. */
export const SOON = { timeout: 10_000, interval: 20 };

/** One message that a client got. */
export interface Got {
  readonly type: string;
  readonly body: unknown;
}

/** What a client hears after it sent something. */
export interface Answer {
  readonly ok: boolean;
  readonly problem?: {
    readonly code: string;
    readonly status: number;
    readonly errors?: readonly { field: string; code: string }[];
  };
}

/** How a client connects. */
export interface ConnectOptions {
  /** `websocket`, or `polling` for a client behind a proxy that lets nothing else through. */
  readonly transport?: "websocket" | "polling";
  readonly headers?: Readonly<Record<string, string>>;
}

/** A device with a live connection, as our own apps make it. */
export class LiveClient {
  /** Everything that came, in its order. */
  readonly got: Got[] = [];
  /** Why it wasn't let in. */
  refusal: unknown;

  constructor(readonly socket: Socket) {
    socket.onAny((type: string, body: unknown) => {
      this.got.push({ type, body });
    });
    socket.on("connect_error", (error: Error & { data?: unknown }) => {
      this.refusal = error.data ?? error.message;
    });
  }

  /** The bodies of the messages of a type. */
  of(type: string): unknown[] {
    return this.got.filter((one) => one.type === type).map(({ body }) => body);
  }

  /** Waits until this many of a type are there. */
  async hears(type: string, count = 1): Promise<unknown[]> {
    await vi.waitFor(() => {
      expect(this.refusal).toBeUndefined();
      expect(this.of(type).length).toBeGreaterThanOrEqual(count);
    }, SOON);
    return this.of(type);
  }

  /** Waits until the server has ended it, and gives the reason. */
  async ended(): Promise<unknown> {
    await vi.waitFor(() => {
      expect(this.socket.connected).toBe(false);
    }, SOON);
    return this.of("ENDED")[0];
  }

  async send(type: string, body: unknown): Promise<Answer> {
    return (await this.socket
      .timeout(10_000)
      .emitWithAck(type, body)) as Answer;
  }

  /** Goes away as an app does that is closed. */
  leave(): void {
    this.socket.disconnect();
  }
}

/** Gets a ticket as somebody. */
export async function ticketOf(who: Person): Promise<string> {
  const body = (await who.post("/v1/live-tickets").expect(201)).body as object;
  return (body as { ticket: string }).ticket;
}

/** Tries a ticket, and doesn't wait for anything. */
export function knock(
  address: string,
  ticket: unknown,
  { transport = "websocket", headers = { Origin: WEB } }: ConnectOptions = {},
): Socket {
  return io(address, {
    path: "/v1/live",
    auth: { ticket },
    transports: [transport],
    extraHeaders: { ...headers },
    reconnection: false,
    forceNew: true,
  });
}

/** Connects and waits for `READY`. */
export async function connect(
  address: string,
  who: Member,
  options?: ConnectOptions,
): Promise<LiveClient> {
  const client = new LiveClient(knock(address, await ticketOf(who), options));
  await client.hears("READY");
  return client;
}

/** What a client hears that isn't let in. */
export async function refusalOf(socket: Socket): Promise<unknown> {
  const [error] = (await once(socket as never, "connect_error")) as [
    Error & { data?: unknown },
  ];
  socket.disconnect();
  return error.data;
}
