import type { IncomingMessage, Server as HttpServer } from "node:http";
import {
  type BeforeApplicationShutdown,
  Injectable,
  type OnApplicationBootstrap,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpAdapterHost } from "@nestjs/core";
import type { Express } from "express";
import { Server, type Socket } from "socket.io";
import type { Env } from "@/config/env.schema.js";
import { describeFailure } from "@/shared/errors/problem-details.filter.js";
import { OperatorLimits } from "@/shared/operator-settings/operator-limits.js";
import { RateLimiter } from "@/shared/rate-limits/rate-limiter.js";
import type { LiveConnection } from "../connections/live-connection.js";
import { LiveConnections } from "../connections/live-connections.js";
import { Traffic } from "../connections/traffic.js";
import { LiveTicketInvalidError } from "../live.errors.js";
import { LiveConversations } from "../live-conversations.js";
import { LIVE_PATH } from "../live-message.js";
import { LiveTimes } from "../live-times.js";
import { type LiveAnswer, LiveMessages } from "../messages/live-messages.js";
import { LiveRelay } from "../relay/live-relay.js";
import { addressOf, type IsProxy } from "./address-of.js";
import { LiveAdmission } from "./live-admission.js";

/** The largest message (API-LIVE-03). Socket.IO closes the connection of a larger one before it is in memory. */
const MAX_MESSAGE_BYTES = 1024 * 1024;
/** How long somebody may be connected without a ticket. */
const TICKET_WAIT_MS = 10_000;

/** What is known of a connection of Engine.IO, which carries one of Socket.IO. */
interface Wire {
  readonly traffic: Traffic;
  connection?: LiveConnection;
  /** Whether a ticket is being checked. */
  isAsking: boolean;
}

/**
 * Socket.IO at `/v1/live` (ADR 0004). It answers before Express and before the counting of open requests: a client that can't use
 * WebSockets always has one request open, and those would use up the limit for overload (API-LIVE-04c).
 */
@Injectable()
export class LiveServer
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private server: Server | undefined;
  private readonly wires = new WeakMap<Socket["conn"], Wire>();

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly host: HttpAdapterHost,
    private readonly relay: LiveRelay,
    private readonly admission: LiveAdmission,
    private readonly connections: LiveConnections,
    private readonly conversations: LiveConversations,
    private readonly messages: LiveMessages,
    private readonly limiter: RateLimiter,
    private readonly limits: OperatorLimits,
    private readonly times: LiveTimes,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Runs in `app.listen()`, so after `protectApp`: what is added last answers first. */
  onApplicationBootstrap(): void {
    // Typed as if it were always there. A command, such as the seed, starts the app without a server.
    const httpAdapter = this.host.httpAdapter as
      HttpAdapterHost["httpAdapter"] | null;
    if (httpAdapter === null) return;
    const server = new Server({
      path: LIVE_PATH,
      serveClient: false,
      adapter: this.relay.adapter(),
      maxHttpBufferSize: MAX_MESSAGE_BYTES,
      connectTimeout: TICKET_WAIT_MS,
      pingInterval: this.times.beatMs,
      pingTimeout: this.times.answerMs,
      cors: {
        origin: this.config.get("WEB_ORIGIN", { infer: true }),
        credentials: true, // the cookie with which the gateway finds the same copy again
      },
      allowRequest: (request, answer) => {
        void this.mayTry(request).then((may) => {
          answer(null, may);
        });
      },
    });
    server.attach(httpAdapter.getHttpServer() as HttpServer);
    server.engine.on("connection", (wire: Socket["conn"]) => {
      this.watch(wire);
    });
    server.use((socket, next) => {
      void this.enter(socket).then(next);
    });
    server.on("connection", (socket) => {
      this.welcome(socket);
    });
    this.server = server;
    void this.relay.listen(server, (order) => {
      this.connections.obey(order);
    });
  }

  /** In tests, and when the app stops without having been asked: `LiveClock` has done it otherwise. */
  async beforeApplicationShutdown(): Promise<void> {
    await this.connections.endAll("SERVER_STOPPING");
    // Not `close()` of the server: it would also close that of Nest.
    await this.server?.of("/").adapter.close();
    this.server?.engine.close();
  }

  /** No guard of Nest sees these requests. So the limit for one address is counted here, for each new connection. */
  private async mayTry(request: IncomingMessage): Promise<boolean> {
    const express = this.host.httpAdapter.getInstance<Express>();
    const isProxy = express.get("trust proxy fn") as IsProxy;
    const address = addressOf(request, isProxy);
    const { hits } = await this.limiter.count(
      `live-address:${address}`,
      60_000,
    );
    return hits <= this.limits.of("addressRequestsPerMinute");
  }

  private watch(wire: Socket["conn"]): void {
    const known: Wire = {
      isAsking: false,
      traffic: new Traffic(wire, {
        flooded: () => {
          if (known.connection === undefined) wire.close(true);
          else known.connection.end("TOO_MANY_MESSAGES");
        },
        stuck: () => {
          wire.close(true);
        },
      }),
    };
    this.wires.set(wire, known);
  }

  /** Gives the error with which the client is refused. */
  private async enter(socket: Socket): Promise<Error | undefined> {
    const wire = this.wires.get(socket.conn);
    try {
      // One connection on each, or a ticket for one would open several.
      if (wire === undefined || wire.isAsking || wire.connection !== undefined)
        throw new LiveTicketInvalidError();
      wire.isAsking = true;
      try {
        wire.connection = await this.admission.admit(socket, wire.traffic);
      } finally {
        wire.isAsking = false;
      }
      return undefined;
    } catch (error) {
      const data = describeFailure(error, LIVE_PATH, "a live connection");
      return Object.assign(new Error("The connection was refused"), { data });
    }
  }

  private welcome(socket: Socket): void {
    const connection = this.wires.get(socket.conn)?.connection;
    if (connection === undefined) {
      socket.disconnect(true);
      return;
    }
    // Without this, a broken packet would stop the whole app.
    socket.on("error", () => undefined);
    if (!connection.begin()) return;
    connection.inOrder(async () => {
      connection.ready(await this.conversations.of(connection));
    });
    // `next` is never called: a client chooses the names of its events, and must not reach the listeners of Socket.IO with them.
    socket.use(([type, ...values]) => {
      this.receive(connection, type, values);
    });
  }

  private receive(
    connection: LiveConnection,
    type: string,
    values: readonly unknown[],
  ): void {
    const last = values.at(-1);
    const answer =
      typeof last === "function" ? (last as (said: LiveAnswer) => void) : null;
    connection.inOrder(async () => {
      const said = await this.messages.answer(type, values[0], {
        caller: connection.caller,
        connectionId: connection.id,
      });
      answer?.(said);
    });
  }
}
