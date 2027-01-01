import type { EndReason } from "../live-message.js";

/**
 * What the copies of the app tell each other. It goes the same way as the messages, so it keeps its place between them: nobody gets a
 * message of a conversation that was sent after they left it.
 */
export type LiveOrder =
  /** Nothing to do. Whoever sent it knows now that this copy hears the others. */
  | { readonly kind: "HELLO"; readonly from: string }
  /** Look at once whether these people may still be connected. */
  | {
      readonly kind: "CHECK_PEOPLE";
      readonly userIds: readonly string[];
      /** Only the connections of this login. */
      readonly sessionId?: string;
      /** What to say when their login has ended. `SIGNED_OUT` without it. */
      readonly reason?: EndReason;
      /** A login that goes on under a new ID: its connection is opened again. */
      readonly renewedSessionId?: string;
    }
  | { readonly kind: "CHECK_ORGANIZATION"; readonly organizationId: string }
  /** They missed something. When they connect again, they ask for what happened. */
  | {
      readonly kind: "RECONNECT";
      readonly organizationIds: readonly string[] | "ALL";
    }
  | {
      readonly kind: "ENTER" | "LEAVE";
      readonly organizationId: string;
      readonly conversationId: string;
      readonly userIds: readonly string[];
    }
  | {
      readonly kind: "CLOSE";
      readonly organizationId: string;
      readonly conversationId: string;
    };
