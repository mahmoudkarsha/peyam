import type { LiveMessage } from "@/shared/live/live-message.js";
import type { Presence } from "./ports/presence-board.js";

/** A presence, as the contract describes it: the same over HTTP and in `PRESENCE_CHANGED`. */
export interface PresenceResponse {
  userId: string;
  online: boolean;
  /** Missing while they are online, and when they never were. */
  lastSeenAt?: string;
}

/** Puts a presence into the words of the contract. */
export function toPresenceResponse({
  userId,
  isOnline,
  lastSeenAt,
}: Presence): PresenceResponse {
  return {
    userId,
    online: isOnline,
    ...(lastSeenAt !== undefined && { lastSeenAt: lastSeenAt.toISOString() }),
  };
}

/** What everybody in the organization hears. */
export function presenceChanged(presence: Presence): LiveMessage {
  return {
    type: "PRESENCE_CHANGED",
    body: { presence: toPresenceResponse(presence) },
  };
}
