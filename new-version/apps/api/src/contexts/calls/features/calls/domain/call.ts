import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import type { CallRoute } from "../../../shared/call-route.js";
import type { CallChange, WholeEndReason } from "./call.changes.js";
import {
  CallFullError,
  CallIsDirectError,
  CallNotFoundError,
  CallNotJoinedError,
  CallNotRingingError,
  CallParticipantIsSelfError,
  CallParticipantNotFoundError,
  CallRemovedError,
} from "./call.errors.js";
import { CONNECTING_MS, REMOVED_MS } from "./call-rules.js";

/** `PREPARED`: nobody but who started it knows of it yet. */
export type CallStatus = "PREPARED" | "RINGING" | "ONGOING" | "ENDED";

/** Somebody for whom it rings or rang, or who is or was in it. */
export interface CallPerson {
  readonly userId: string;
  readonly state: "RINGING" | "JOINED" | "LEFT";
  /** The login with which they joined. */
  readonly sessionId?: string | undefined;
  /** Which of their connections to the media server counts. */
  readonly mediaConnection?: string | undefined;
  /** Missing for somebody who only heard it ring. */
  readonly joinedAt?: Date | undefined;
  readonly connectedAt?: Date | undefined;
  readonly removedAt?: Date | undefined;
}

/** Everything that is known about a call. */
export interface CallState {
  readonly id: string;
  readonly organizationId: string;
  readonly conversationId: string;
  readonly conversationType: "DIRECT" | "GROUP";
  readonly route: CallRoute;
  readonly status: CallStatus;
  readonly video: boolean;
  readonly recorded: boolean;
  readonly startedBy: string;
  readonly startedAt: Date;
  readonly answeredAt?: Date | undefined;
  readonly endedAt?: Date | undefined;
  /** The two live connections that carry a direct call. */
  readonly callerConnection?: string | undefined;
  readonly calleeConnection?: string | undefined;
  readonly screenSharedBy?: string | undefined;
  readonly screenTrack?: string | undefined;
  readonly people: readonly CallPerson[];
}

/** With what somebody answers or joins. */
export interface Arrival {
  readonly userId: string;
  readonly sessionId?: string | undefined;
  readonly at: Date;
}

/** Who wants to do something to others in the call. */
export interface Moderator {
  readonly userId: string;
  /** An admin of the group, or an owner or admin of the organization. */
  readonly isAdministrator: boolean;
}

/** A call of a conversation, from the first press on the button to its end. One object decides, so two copies of the app can't disagree. */
export class Call {
  private readonly changes: CallChange[] = [];

  private constructor(private current: CallState) {}

  /** A new call, with who started it in it. Nobody hears of it yet. */
  static prepare(
    values: Omit<CallState, "status" | "people" | "answeredAt" | "endedAt">,
    sessionId?: string,
  ): Call {
    const { startedBy: userId, startedAt: joinedAt } = values;
    return new Call({
      ...values,
      status: "PREPARED",
      people: [{ userId, state: "JOINED", sessionId, joinedAt }],
    });
  }

  static restore(state: CallState): Call {
    return new Call(state);
  }

  get state(): CallState {
    return this.current;
  }

  get isOver(): boolean {
    return this.current.status === "ENDED";
  }

  /** Who is in it now. */
  get joined(): readonly CallPerson[] {
    return this.current.people.filter(({ state }) => state === "JOINED");
  }

  /** Who was in it at any time. */
  get everJoined(): readonly string[] {
    return this.current.people
      .filter(({ joinedAt }) => joinedAt !== undefined)
      .map(({ userId }) => userId);
  }

  /** What happened since the last time somebody asked. */
  takeChanges(): readonly CallChange[] {
    return this.changes.splice(0);
  }

  isJoined(userId: string): boolean {
    return this.find(userId)?.state === "JOINED";
  }

  /** What it is for somebody, as the contract names it. */
  stateFor(userId: string): "NONE" | "RINGING" | "JOINED" {
    const state = this.find(userId)?.state;
    return state === undefined || state === "LEFT" ? "NONE" : state;
  }

  /** Lets it ring for these people. Without anybody, the group only sees that there is a call. */
  ring(userIds: readonly string[]): void {
    if (this.current.status !== "PREPARED") throw new CallNotFoundError();
    this.become({
      status: "RINGING",
      people: [
        ...this.current.people,
        ...userIds.map((userId) => ({ userId, state: "RINGING" as const })),
      ],
    });
    this.changes.push({ kind: "RANG", userIds });
  }

  /**
   * The offer of a direct call came: now it rings, and belongs to this connection.
   *
   * @throws CallNotFoundError when it isn't theirs, or had its offer already.
   */
  offer(userId: string, connection: string, calledId: string): void {
    const { route, startedBy, status } = this.current;
    if (route !== "DIRECT" || startedBy !== userId || status !== "PREPARED")
      throw new CallNotFoundError();
    this.become({ callerConnection: connection });
    this.ring([calledId]);
  }

  /**
   * The other person takes a direct call, with this connection.
   *
   * @throws CallNotRingingError when it doesn't ring for them (any more).
   */
  answer(arrival: Arrival, connection: string): void {
    if (
      this.current.route !== "DIRECT" ||
      this.stateFor(arrival.userId) !== "RINGING"
    )
      throw new CallNotRingingError();
    this.become({ calleeConnection: connection });
    this.enter(arrival);
  }

  /**
   * Somebody answers, joins, or comes again from another device.
   *
   * @throws CallIsDirectError
   * @throws CallRemovedError within 5 minutes after they were removed.
   * @throws CallFullError
   */
  join(arrival: Arrival, maxPeople: number): void {
    const { route, status } = this.current;
    if (status === "PREPARED") throw new CallNotFoundError();
    if (route === "DIRECT") throw new CallIsDirectError();
    const { userId, at } = arrival;
    const removedAt = this.find(userId)?.removedAt;
    if (
      removedAt !== undefined &&
      at.getTime() - removedAt.getTime() < REMOVED_MS
    )
      throw new CallRemovedError();
    if (!this.isJoined(userId) && this.joined.length >= maxPeople)
      throw new CallFullError();
    this.enter(arrival);
  }

  /**
   * They don't want it. Between two it is over.
   *
   * @throws CallNotRingingError
   */
  reject(userId: string, at: Date): void {
    if (this.stateFor(userId) !== "RINGING") throw new CallNotRingingError();
    if (this.current.conversationType === "DIRECT") this.end("REJECTED", at);
    else this.stopRinging([userId], "REJECTED");
  }

  /** @throws CallNotJoinedError */
  hangUp(userId: string, at: Date): void {
    if (!this.isJoined(userId)) throw new CallNotJoinedError();
    this.leave(userId, at);
  }

  /**
   * Somebody is out, for whatever reason. Between two it is over, and so it is when the last one goes. Nothing happens for who isn't in it.
   *
   * @param reason - What it says when that ends the call.
   */
  leave(userId: string, at: Date, reason: WholeEndReason = "ENDED"): void {
    const state = this.stateFor(userId);
    if (state === "RINGING" && this.current.conversationType === "GROUP")
      this.stopRinging([userId], "NO_ANSWER");
    else if (state !== "NONE") this.takeOut(userId, at, reason, false);
  }

  /** The 45 seconds are over. Who was called and didn't come isn't called any more, and without anybody else it is over. */
  stopWaiting(at: Date): void {
    const { status, people } = this.current;
    if (status === "RINGING") this.end("NO_ANSWER", at);
    else if (status === "ONGOING")
      this.stopRinging(
        people
          .filter(({ state }) => state === "RINGING")
          .map(({ userId }) => userId),
        "NO_ANSWER",
      );
  }

  /** It is over for everybody. Nothing happens when it was already. */
  end(reason: WholeEndReason, at: Date): void {
    const { status, people } = this.current;
    if (status === "ENDED") return;
    this.changes.push({
      kind: "ENDED",
      reason,
      userIds: people
        .filter(({ state }) => state !== "LEFT")
        .map(({ userId }) => userId),
      wasPrepared: status === "PREPARED",
    });
    this.become({
      status: "ENDED",
      endedAt: at,
      screenSharedBy: undefined,
      screenTrack: undefined,
      people: people.map((person) => ({ ...person, state: "LEFT" as const })),
    });
  }

  /**
   * Whether somebody may mute, remove or end for others.
   *
   * @throws CallIsDirectError
   * @throws CallNotJoinedError
   * @throws ForbiddenError
   */
  refuseUnlessModerator({ userId, isAdministrator }: Moderator): void {
    if (this.current.route === "DIRECT") throw new CallIsDirectError();
    if (!this.isJoined(userId)) throw new CallNotJoinedError();
    if (!isAdministrator && this.current.startedBy !== userId)
      throw new ForbiddenError();
  }

  /** @throws CallParticipantNotFoundError */
  refuseUnlessIn(userId: string): void {
    if (!this.isJoined(userId)) throw new CallParticipantNotFoundError();
  }

  /**
   * Takes somebody out for five minutes.
   *
   * @throws CallParticipantIsSelfError
   * @throws CallParticipantNotFoundError
   */
  remove(userId: string, by: string, at: Date): void {
    if (userId === by) throw new CallParticipantIsSelfError();
    this.refuseUnlessIn(userId);
    this.change(userId, { removedAt: at });
    this.takeOut(userId, at, "ENDED", true);
  }

  /** They are connected to the media server. False for somebody who has no place in the call. */
  connected(userId: string, connection: string, at: Date): boolean {
    if (this.current.route === "DIRECT" || !this.isJoined(userId)) return false;
    this.change(userId, { mediaConnection: connection, connectedAt: at });
    return true;
  }

  /** Their connection to the media server is gone. Nothing happens when they have another one by now. */
  disconnected(
    userId: string,
    connection: string,
    { at, onPurpose }: { readonly at: Date; readonly onPurpose: boolean },
  ): void {
    if (this.find(userId)?.mediaConnection !== connection) return;
    this.leave(userId, at, onPurpose ? "ENDED" : "FAILED");
  }

  /**
   * What the media server says about who is connected. Who should be and isn't is out, except when they have only just joined.
   *
   * @param connections - By the ID of the person.
   */
  compareWithRoom(connections: ReadonlyMap<string, string>, at: Date): void {
    for (const { userId, joinedAt, mediaConnection } of this.joined) {
      const connection = connections.get(userId);
      if (connection !== undefined) {
        if (connection !== mediaConnection)
          this.connected(userId, connection, at);
      } else if (
        joinedAt === undefined ||
        at.getTime() - joinedAt.getTime() > CONNECTING_MS
      )
        this.leave(userId, at, "FAILED");
    }
  }

  /** One of the two connections of a direct call is gone, and the call with it. */
  connectionLost(connection: string, at: Date): void {
    const { callerConnection, calleeConnection } = this.current;
    if (connection === callerConnection || connection === calleeConnection)
      this.end("FAILED", at);
  }

  /**
   * The other side of a direct call, for whoever has one of its two connections. Undefined while nobody has answered.
   *
   * @throws CallNotJoinedError from any other connection.
   */
  otherSide(
    userId: string,
    connection: string,
  ): { userId: string; connectionId: string } | undefined {
    const { callerConnection, calleeConnection, startedBy } = this.current;
    const isCaller = userId === startedBy && connection === callerConnection;
    const isCallee = userId !== startedBy && connection === calleeConnection;
    if (!isCaller && !isCallee) throw new CallNotJoinedError();
    const other = this.joined.find((person) => person.userId !== userId);
    const connectionId = isCaller ? calleeConnection : callerConnection;
    return other === undefined || connectionId === undefined
      ? undefined
      : { userId: other.userId, connectionId };
  }

  /**
   * They show their screen. Who did until now doesn't any more.
   *
   * @param track - On the media server, when it is known.
   * @throws CallNotJoinedError
   */
  shareScreen(userId: string, track?: string): void {
    if (!this.isJoined(userId)) throw new CallNotJoinedError();
    const { screenSharedBy: before, screenTrack } = this.current;
    if (before === userId) {
      this.become({ screenTrack: track ?? screenTrack });
      return;
    }
    if (before !== undefined) {
      this.changes.push(
        { kind: "SCREEN_TAKEN", userId: before },
        { kind: "SCREEN", userId: before, isShared: false },
      );
    }
    this.become({ screenSharedBy: userId, screenTrack: track });
    this.changes.push({ kind: "SCREEN", userId, isShared: true });
  }

  /** @param track - Only when it is this one: an older one that ends says nothing about the one that is shown. */
  stopSharing(userId: string, track?: string): void {
    const { screenSharedBy, screenTrack } = this.current;
    const isOlder =
      track !== undefined && screenTrack !== undefined && track !== screenTrack;
    if (screenSharedBy !== userId || isOlder) return;
    this.become({ screenSharedBy: undefined, screenTrack: undefined });
    this.changes.push({ kind: "SCREEN", userId, isShared: false });
  }

  private enter({ userId, sessionId, at }: Arrival): void {
    const rang = this.stateFor(userId) === "RINGING";
    const wasIn = this.isJoined(userId);
    const { status, startedBy, answeredAt } = this.current;
    this.put({ userId, state: "JOINED", sessionId, joinedAt: at });
    if (status === "RINGING" && userId !== startedBy)
      this.become({ status: "ONGOING", answeredAt: answeredAt ?? at });
    if (rang)
      this.changes.push({
        kind: "STOPPED_RINGING",
        userIds: [userId],
        reason: "ANSWERED_ELSEWHERE",
      });
    if (!wasIn) this.changes.push({ kind: "PEOPLE" });
  }

  private takeOut(
    userId: string,
    at: Date,
    reason: WholeEndReason,
    isRemoved: boolean,
  ): void {
    const isLast = this.joined.every((person) => person.userId === userId);
    if (this.current.conversationType === "DIRECT" || isLast) {
      this.end(isRemoved ? "ENDED_BY_MODERATOR" : reason, at);
      return;
    }
    this.stopSharing(userId);
    this.change(userId, { state: "LEFT", mediaConnection: undefined });
    this.changes.push({ kind: "OUT", userId, isRemoved }, { kind: "PEOPLE" });
  }

  private stopRinging(
    userIds: readonly string[],
    reason: "REJECTED" | "NO_ANSWER",
  ): void {
    if (userIds.length === 0) return;
    for (const userId of userIds) this.change(userId, { state: "LEFT" });
    this.changes.push({ kind: "STOPPED_RINGING", userIds, reason });
  }

  private find(userId: string): CallPerson | undefined {
    return this.current.people.find((person) => person.userId === userId);
  }

  private change(userId: string, values: Partial<CallPerson>): void {
    const person = this.find(userId);
    if (person !== undefined) this.put({ ...person, ...values });
  }

  private put(person: CallPerson): void {
    const others = this.current.people.filter(
      ({ userId }) => userId !== person.userId,
    );
    this.become({ people: [...others, person] });
  }

  private become(values: Partial<CallState>): void {
    this.current = { ...this.current, ...values };
  }
}
