import type { Call } from "../../domain/call.js";

/** Keeps the calls that go on, and for a day those that are over. Every call is inside `runFor(organizationId, …)`. */
export abstract class CallRepository {
  /** Makes everybody else who starts a call there or with them wait until the transaction ends. */
  abstract hold(
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void>;
  /** The call of a conversation that isn't over, also one that nobody hears yet. */
  abstract ofConversation(conversationId: string): Promise<string | undefined>;
  /** Who of them is in a call of this organization. */
  abstract inCall(userIds: readonly string[]): Promise<ReadonlySet<string>>;
  /** Who of them is in a call, or hears one ring. */
  abstract busy(userIds: readonly string[]): Promise<ReadonlySet<string>>;
  /** @throws CallAlreadyJoinedError when somebody in it is in another one, also of another organization. */
  abstract add(call: Call): Promise<void>;
  /** Nobody else changes it until the transaction ends. Undefined when it is over. */
  abstract lock(id: string): Promise<Call | undefined>;
  abstract find(id: string): Promise<Call | undefined>;
  /** @throws CallAlreadyJoinedError as `add`. */
  abstract save(call: Call): Promise<void>;
  /** Those that others know of, the newest first. */
  abstract goingOn(): Promise<Call[]>;
  /** Every one that isn't over, or only those that somebody is in or hears. */
  abstract unfinished(userId?: string): Promise<string[]>;
  /** The direct call that a live connection carries. */
  abstract carriedBy(connection: string): Promise<string | undefined>;
  /** False when somebody took this round already, or the call is over. */
  abstract takeRound(id: string, round: number): Promise<boolean>;
  /** Returns how many. */
  abstract removeEnded(before: Date, limit: number): Promise<number>;
}
