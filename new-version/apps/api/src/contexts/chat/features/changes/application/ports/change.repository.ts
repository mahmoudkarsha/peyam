import type { ChangePosition } from "../../../../shared/change-cursor.js";
import type { StoredMessage } from "../../../../shared/message.js";
import type { ChangeWindow } from "../../domain/change-window.js";

/** Whose changes, and how many of a part after which one. */
export interface ChangeQuery {
  readonly userId: string;
  readonly window: ChangeWindow;
  readonly after?: ChangePosition["after"];
  readonly limit: number;
}

/** A message that is new or was changed. */
export interface ChangedMessage {
  /** The transaction that did it. */
  readonly xid: bigint;
  readonly message: StoredMessage;
  /** The newest message when the reader joined. */
  readonly joinedNumber: number;
}

/** Finds what changed for somebody. Every call is inside `runFor(organizationId, …)`, and finds only what they may see. */
export abstract class ChangeRepository {
  /** Their conversations that are new or changed, in the order of their IDs. */
  abstract conversations(query: ChangeQuery): Promise<string[]>;
  /** In the order of the changes. */
  abstract messages(query: ChangeQuery): Promise<ChangedMessage[]>;
  /** What they are no longer in, in the order of the IDs. */
  abstract removals(query: ChangeQuery): Promise<string[]>;
}
