import type { EventEmitter } from "node:events";

/** What a client may send, however small it is (`contracts/asyncapi.yaml`). */
export const MAX_MESSAGES = 1000;
const WINDOW_MS = 10_000;
/** What may wait for a client that reads too slowly (API-LIVE-03). */
export const MAX_WAITING = 1024 * 1024;
/** What a client may have sent before we have worked on it: some messages of the largest size. */
export const MAX_UNREAD = 8 * 1024 * 1024;

/** A packet of Engine.IO, which carries Socket.IO. */
interface Packet {
  readonly data?: string | Buffer;
}

/** What happens when a client goes too far. */
export interface TrafficActions {
  /** It sends too much. */
  readonly flooded: () => void;
  /** It doesn't read what we send. It can't hear why it is cut off. */
  readonly stuck: () => void;
}

/** Counts what goes over one connection in both directions, from its first moment on: also before anybody said who they are. */
export class Traffic {
  private countedSince = performance.now();
  private messages = 0;
  private waiting = 0;
  private unread = 0;

  /** @param wire - The connection of Engine.IO. */
  constructor(
    wire: EventEmitter,
    private readonly actions: TrafficActions,
  ) {
    wire.on("packet", ({ data }: Packet) => {
      this.received(data?.length ?? 0);
    });
    wire.on("packetCreate", ({ data }: Packet) => {
      this.waiting += data?.length ?? 0;
      if (this.waiting > MAX_WAITING) actions.stuck();
    });
    // It handed everything on, and does so again only when that was sent. So at most this and one more round are in memory.
    wire.on("flush", () => {
      this.waiting = 0;
    });
  }

  /** Everything that the client sent is done. */
  allRead(): void {
    this.unread = 0;
  }

  private received(size: number): void {
    const now = performance.now();
    if (now - this.countedSince >= WINDOW_MS) {
      this.countedSince = now;
      this.messages = 0;
    }
    this.messages += 1;
    this.unread += size;
    if (this.messages > MAX_MESSAGES || this.unread > MAX_UNREAD)
      this.actions.flooded();
  }
}
