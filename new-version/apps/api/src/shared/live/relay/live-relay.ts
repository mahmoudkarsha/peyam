import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createAdapter } from "@socket.io/redis-streams-adapter";
import { Emitter } from "@socket.io/redis-streams-emitter";
import { Redis } from "ioredis";
import type { Server } from "socket.io";
import type { Env } from "@/config/env.schema.js";
import { MEMORY_STORE } from "@/shared/memory/memory.module.js";
import type { LiveMessage } from "../live-message.js";
import type { LiveOrder } from "./live-order.js";

/** What `MEMORY_STORE` puts before every key. The adapter has connections of its own, which don't. */
const PREFIX = "api:";
const STREAM = "live:messages";
/** The most entries in the stream, about. */
const MAX_ENTRIES = 5000;
/** A copy that couldn't read for longer lets its clients connect again. So nothing older is ever needed, and texts don't stay. */
const KEPT_MS = 5 * 60_000;
/** How long one question to the stream waits. A stopping copy ends after that at the latest. */
const WAIT_MS = 2000;
const HELLO_MS = 100;
const SLOW_START_MS = 10_000;
/** So many organizations are remembered while Redis is away. After that, everybody connects again. */
const MAX_REMEMBERED = 1000;
const ORDER = "LIVE_ORDER";

/** For whom a message is. At least one room: without any, Socket.IO sends it to everybody. */
export interface Audience {
  readonly organizationId: string;
  readonly rooms: readonly string[];
  readonly except?: readonly string[];
}

/**
 * Brings every message and every order to all copies of the app, through one stream in Redis. The worker can send too, and holds no
 * connection. A copy that loses Redis for a moment goes on where it stopped.
 */
@Injectable()
export class LiveRelay implements OnApplicationShutdown {
  private readonly logger = new Logger(LiveRelay.name);
  private readonly id = randomUUID();
  private readonly reader: Redis;
  private readonly emitter: Emitter;
  /** The organizations that missed something while Redis was away. */
  private readonly missed = new Set<string>();
  private writing: Promise<unknown> = Promise.resolve();
  private hears = false;
  private isOver = false;

  constructor(
    @Inject(MEMORY_STORE) private readonly store: Redis,
    config: ConfigService<Env, true>,
  ) {
    // It waits for news, and when Redis is away it waits until it is back.
    this.reader = new Redis(config.get("MEMORY_STORE_URL", { infer: true }), {
      maxRetriesPerRequest: null,
    });
    this.reader.on("error", (error) => {
      this.logger.warn({ err: error }, "live messages wait for Redis");
    });
    handleSubscribing(this.reader);
    // The package throws away whether it worked. So it gets something that looks like Redis, and remembers it.
    const writer = {
      xadd: (entry: string[]) => {
        this.writing = store.xadd(...(entry as [string, string, string]));
        return this.writing;
      },
    };
    this.emitter = new Emitter(writer, {
      streamName: STREAM,
      maxLen: MAX_ENTRIES,
    });
  }

  /** Whether this copy hears the others. Before that, a new connection could miss a message. */
  get isHearing(): boolean {
    return this.hears;
  }

  /** What a server of Socket.IO reads the stream with. */
  adapter(): ReturnType<typeof createAdapter> {
    return createAdapter(this.reader, {
      streamName: `${PREFIX}${STREAM}`,
      channelPrefix: `${PREFIX}live`,
      sessionKeyPrefix: `${PREFIX}live:session:`,
      blockTimeInMs: WAIT_MS,
      onlyPlaintext: true,
    });
  }

  /** Gives this copy the orders of all copies, also its own. */
  async listen(server: Server, obey: (order: LiveOrder) => void) {
    server.of("/").on(ORDER as "connection", (value: unknown) => {
      const order = value as LiveOrder;
      if (order.kind !== "HELLO") obey(order);
      else if (order.from === this.id) this.hears = true;
    });
    await this.waitUntilHearing();
  }

  /** Never fails: the change is saved, and who missed the message asks for it after connecting again (`recover`). */
  async send(audience: Audience, { type, body }: LiveMessage): Promise<void> {
    const { organizationId, rooms, except = [] } = audience;
    if (rooms.length === 0) return;
    try {
      await this.written(() =>
        this.emitter
          .to([...rooms])
          .except([...except])
          .emit(type, body),
      );
    } catch (error) {
      this.logger.warn({ err: error, type }, "a live message wasn't sent");
      this.remember(organizationId);
    }
  }

  /** Never fails either: whoever connects again is in the right rooms. */
  async orderFor(organizationId: string, order: LiveOrder): Promise<void> {
    try {
      await this.order(order);
    } catch (error) {
      const { kind } = order;
      this.logger.warn({ err: error, kind }, "a live order wasn't sent");
      this.remember(organizationId);
    }
  }

  /** @throws Error when Redis is away. */
  async order(order: LiveOrder): Promise<void> {
    await this.written(() => {
      this.emitter.serverSideEmit(ORDER, order);
    });
  }

  /** Lets everybody connect again who missed something, as soon as Redis answers. */
  async recover(): Promise<void> {
    if (this.missed.size === 0) return;
    const organizationIds = [...this.missed];
    await this.order({
      kind: "RECONNECT",
      organizationIds:
        organizationIds.length < MAX_REMEMBERED ? organizationIds : "ALL",
    });
    for (const id of organizationIds) this.missed.delete(id);
    this.logger.log(
      { organizations: organizationIds.length },
      "clients that missed live messages connect again",
    );
  }

  /** Throws away what every copy has read long ago. */
  async forgetOld(): Promise<void> {
    await this.store.xtrim(STREAM, "MINID", Date.now() - KEPT_MS);
  }

  async onApplicationShutdown(): Promise<void> {
    this.isOver = true;
    this.reader.disconnect();
    return Promise.resolve();
  }

  /** The adapter begins to read at some moment, and doesn't say when. It has begun when our own word comes back. */
  private async waitUntilHearing(): Promise<void> {
    const startedAt = performance.now();
    let isLate = false;
    while (!this.hears && !this.isOver) {
      // oxlint-disable-next-line no-await-in-loop -- until one of them comes back
      await this.order({ kind: "HELLO", from: this.id }).catch(() => undefined);
      // oxlint-disable-next-line no-await-in-loop
      await sleep(HELLO_MS, undefined, { ref: false });
      if (isLate || performance.now() - startedAt < SLOW_START_MS) continue;
      isLate = true;
      this.logger.error("this copy doesn't hear the live messages yet");
    }
  }

  private remember(organizationId: string): void {
    if (this.missed.size < MAX_REMEMBERED) this.missed.add(organizationId);
  }

  private async written(emit: () => unknown): Promise<void> {
    emit();
    await this.writing;
  }
}

/**
 * The adapter makes connections of its own from this one, and doesn't look whether their `subscribe` worked. When the app stops before it
 * has, that would be an error that nobody handles. Nothing that we send comes over a channel.
 */
function handleSubscribing(reader: Redis): void {
  const duplicate = reader.duplicate.bind(reader);
  reader.duplicate = (options) => {
    const copy = duplicate(options);
    const subscribe = copy.subscribe.bind(copy) as unknown as (
      channels: string[],
    ) => Promise<number>;
    copy.subscribe = (async (channels: string[]) =>
      subscribe(channels).catch(() => 0)) as unknown as typeof copy.subscribe;
    return copy;
  };
}
