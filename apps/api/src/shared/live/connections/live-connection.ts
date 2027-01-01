import { Logger } from "@nestjs/common";
import type { Socket } from "socket.io";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { type EndReason, roomOf } from "../live-message.js";
import type { LiveOrder } from "../relay/live-order.js";
import type { LiveLogin, Verdict } from "./connection-check.js";
import type { Traffic } from "./traffic.js";

/** For a client that doesn't take its last message. */
const CLOSE_MS = 3000;

const logger = new Logger("LiveConnection");

type RoomOrder = Extract<LiveOrder, { kind: "ENTER" | "LEAVE" | "CLOSE" }>;

/** One connection of one person, in the organization of their login. */
export class LiveConnection implements LiveLogin {
  readonly id: string;
  readonly userId: string;
  readonly organizationId: string;
  readonly sessionId: string;
  /** Resolves when it is closed. */
  readonly closed: Promise<void>;
  /** Set as soon as it has to end, also before it was open. */
  endReason: EndReason | undefined;
  private allowed: Extract<Verdict, { permissions: unknown }> = {
    permissions: [],
    emailVerified: false,
  };
  private isClosed = false;
  private isReady = false;
  /** What came while the conversations were being looked up. */
  private readonly early: RoomOrder[] = [];
  private work: Promise<void> = Promise.resolve();
  private waitingWork = 0;

  constructor(
    private readonly socket: Socket,
    private readonly traffic: Traffic,
    { userId, organizationId, sessionId }: LiveLogin,
  ) {
    this.id = socket.id;
    this.userId = userId;
    this.organizationId = organizationId;
    this.sessionId = sessionId;
    this.closed = new Promise<void>((resolve) => {
      if (socket.conn.readyState === "closed") resolve();
      else
        socket.conn.once("close", () => {
          resolve();
        });
    }).then(() => {
      this.isClosed = true;
    });
  }

  /** Whether it was lost, or has to end. */
  get isOver(): boolean {
    return (
      this.isClosed ||
      this.endReason !== undefined ||
      this.socket.conn.readyState !== "open"
    );
  }

  /** Who is on the other side, with what they may do since the last check. */
  get caller(): MemberCaller {
    return {
      id: this.userId,
      sessionId: this.sessionId,
      organizationId: this.organizationId,
      permissions: this.allowed.permissions,
      emailVerified: this.allowed.emailVerified,
    };
  }

  /** What the check found out. */
  apply(verdict: Verdict): void {
    if ("ends" in verdict) this.end(verdict.ends);
    else this.allowed = verdict;
  }

  /** The client is connected. False when the reason to end it came a moment before that. */
  begin(): boolean {
    if (this.endReason === undefined) return true;
    this.sayGoodbye(this.endReason);
    return false;
  }

  /** From here on it gets every message. All in one moment, so that `READY` is the first one and nothing gets lost before it. */
  ready(conversationIds: readonly string[]): void {
    if (this.isOver) return;
    const { organizationId, userId } = this;
    void this.socket.join([
      roomOf.organization(organizationId),
      roomOf.person(this),
      roomOf.connection(organizationId, this.id),
      roomOf.session(organizationId, this.sessionId),
      ...conversationIds.map((id) => roomOf.conversation(organizationId, id)),
    ]);
    this.isReady = true;
    for (const order of this.early.splice(0)) this.move(order);
    this.socket.emit("READY", { userId, organizationId });
  }

  /** Enters or leaves the room of a conversation. */
  move(order: RoomOrder): void {
    if (order.organizationId !== this.organizationId) return;
    if (order.kind !== "CLOSE" && !order.userIds.includes(this.userId)) return;
    if (!this.isReady) {
      this.early.push(order);
      return;
    }
    const room = roomOf.conversation(
      order.organizationId,
      order.conversationId,
    );
    if (order.kind === "ENTER") void this.socket.join(room);
    else void this.socket.leave(room);
  }

  /** Does one thing after the other, so that the messages of a client keep their order. When one fails, the client connects again. */
  inOrder(work: () => Promise<void>): void {
    this.waitingWork += 1;
    this.work = this.work.then(async () => {
      try {
        if (!this.isOver) await work();
      } catch (error) {
        logger.error({ err: error }, "a live connection failed");
        this.end("SERVER_STOPPING");
      }
      this.waitingWork -= 1;
      if (this.waitingWork === 0) this.traffic.allRead();
    });
  }

  /** Says why, and closes. */
  end(reason: EndReason): void {
    if (this.endReason !== undefined) return;
    this.endReason = reason;
    // Not open yet: whoever lets it in sees the reason.
    if (this.socket.connected) this.sayGoodbye(reason);
  }

  /** Closes without a word, for a client that doesn't read. */
  cutOff(): void {
    this.socket.conn.close(true);
  }

  private sayGoodbye(reason: EndReason): void {
    this.socket.emit("ENDED", { reason });
    this.socket.disconnect(true);
    const cutOff = setTimeout(() => {
      this.cutOff();
    }, CLOSE_MS);
    void this.closed.then(() => {
      clearTimeout(cutOff);
    });
  }
}
