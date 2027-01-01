import { Injectable, Logger } from "@nestjs/common";
import type { EndReason } from "../live-message.js";
import type { LiveOrder } from "../relay/live-order.js";
import { ConnectionCheck } from "./connection-check.js";
import { ConnectionRegister } from "./connection-register.js";
import type { LiveConnection } from "./live-connection.js";

/** Hears of a connection that ended, such as to end the call that it carried. */
export type EndedListener = (connection: {
  readonly id: string;
  readonly userId: string;
  readonly organizationId: string;
}) => Promise<void>;

/** After these, the client connects again by itself. Its person stays online for that time. */
const COMES_BACK: ReadonlySet<EndReason | undefined> = new Set([
  "SERVER_STOPPING",
]);

/** The connections of this copy of the app. */
@Injectable()
export class LiveConnections {
  private readonly logger = new Logger(LiveConnections.name);
  private readonly open = new Set<LiveConnection>();
  /** What is still to do for connections that are open or have just ended. */
  private readonly following = new Set<Promise<void>>();
  private readonly listeners: EndedListener[] = [];

  constructor(
    private readonly check: ConnectionCheck,
    private readonly register: ConnectionRegister,
  ) {}

  /** Called in `onModuleInit` of a feature. */
  whenEnded(listener: EndedListener): void {
    this.listeners.push(listener);
  }

  all(): readonly LiveConnection[] {
    return [...this.open];
  }

  /** From now on it hears of every change. Call it before the first check, so that no change falls between them. */
  add(connection: LiveConnection): void {
    this.open.add(connection);
  }

  /** It didn't come in. */
  remove(connection: LiveConnection): void {
    this.open.delete(connection);
  }

  /** Cleans up when it ends, however that happens. Call it when the register has it. */
  follow(connection: LiveConnection): void {
    const followed = connection.closed.then(async () => {
      this.open.delete(connection);
      await this.cleanUp(connection);
      this.following.delete(followed);
    });
    this.following.add(followed);
  }

  /** Does what another copy, or this one, asked all of them to do. */
  obey(order: LiveOrder): void {
    switch (order.kind) {
      case "CHECK_PEOPLE":
        void this.checkPeople(order);
        break;
      case "CHECK_ORGANIZATION":
        void this.look(
          this.all().filter(
            ({ organizationId }) => organizationId === order.organizationId,
          ),
        );
        break;
      case "RECONNECT":
        this.reconnect(order.organizationIds);
        break;
      case "ENTER":
      case "LEAVE":
      case "CLOSE":
        for (const connection of this.open) connection.move(order);
        break;
      case "HELLO":
        break;
    }
  }

  /** Looks at all of them, in one query. */
  async checkAll(): Promise<void> {
    await this.look(this.all());
  }

  /** Ends all of them, and waits until their clients know and nothing is left to do. */
  async endAll(reason: EndReason): Promise<void> {
    for (const connection of this.open) connection.end(reason);
    await Promise.all(this.following);
  }

  private async cleanUp(connection: LiveConnection): Promise<void> {
    const { endReason } = connection;
    if (COMES_BACK.has(endReason)) await this.register.pause(connection);
    else await this.register.close(connection);
    // Nobody may see any more when they were here.
    if (endReason === "MEMBERSHIP_ENDED")
      await this.register.forget(connection).catch(() => undefined);
    await this.tellEnded(connection);
  }

  private async checkPeople({
    userIds,
    sessionId: only,
    reason,
    renewedSessionId,
  }: Extract<LiveOrder, { kind: "CHECK_PEOPLE" }>): Promise<void> {
    const people = new Set(userIds);
    const concerned = this.all().filter(
      ({ userId, sessionId }) =>
        people.has(userId) && (only === undefined || only === sessionId),
    );
    await this.look(concerned, ({ sessionId }) =>
      sessionId === renewedSessionId ? "SERVER_STOPPING" : reason,
    );
  }

  /** @param hint - What to say about a login that has ended, when somebody knows more than the database. */
  private async look(
    connections: readonly LiveConnection[],
    hint?: (connection: LiveConnection) => EndReason | undefined,
  ): Promise<void> {
    try {
      const verdicts = await this.check.look(connections);
      for (const [at, connection] of connections.entries()) {
        const verdict = verdicts[at];
        if (verdict === undefined) continue;
        const said =
          "ends" in verdict && verdict.ends === "SIGNED_OUT"
            ? hint?.(connection)
            : undefined;
        connection.apply(said === undefined ? verdict : { ends: said });
      }
    } catch (error) {
      this.logger.warn(
        { err: error },
        "live connections are checked again in a minute",
      );
    }
  }

  private reconnect(organizationIds: readonly string[] | "ALL"): void {
    for (const connection of this.open)
      if (
        organizationIds === "ALL" ||
        organizationIds.includes(connection.organizationId)
      )
        connection.end("SERVER_STOPPING");
  }

  private async tellEnded({
    id,
    userId,
    organizationId,
  }: LiveConnection): Promise<void> {
    for (const listener of this.listeners)
      try {
        // oxlint-disable-next-line no-await-in-loop -- in the order in which they were added
        await listener({ id, userId, organizationId });
      } catch (error) {
        this.logger.error({ err: error }, "a listener of connections failed");
      }
  }
}
