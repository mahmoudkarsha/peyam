import type { ClientLimit } from "../../../shared/client-messages.js";

/** What can be done over HTTP and over the live connection counts together. */
export const CALL_LIMITS = {
  start: { name: "CALL_START", count: 20, seconds: 60 },
  reject: { name: "CALL_REJECT", count: 30, seconds: 60 },
} as const satisfies Record<string, ClientLimit>;
