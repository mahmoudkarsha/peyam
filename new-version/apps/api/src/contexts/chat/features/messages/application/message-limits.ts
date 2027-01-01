import type { LiveLimit } from "@/shared/live/messages/live-limits.js";

/**
 * How often a person may do something, over all their devices (`contracts/asyncapi.yaml`). Over HTTP and over the live connection, one limit
 * counts for the same thing. Whoever lets a request in takes from it, before the use case.
 */
export const LIMITS = {
  sendMessage: { name: "sendMessage", count: 60, seconds: 10 },
  updateReceipt: { name: "updateReceipt", count: 300, seconds: 10 },
  /** Editing and deleting together. */
  changeMessage: { name: "changeMessage", count: 60, seconds: 60 },
  typing: { name: "typing", count: 40, seconds: 10 },
  poke: { name: "poke", count: 5, seconds: 60 },
} as const satisfies Record<string, LiveLimit>;
