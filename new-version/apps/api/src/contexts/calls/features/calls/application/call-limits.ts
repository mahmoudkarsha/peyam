import type { LiveLimit } from "@/shared/live/messages/live-limits.js";

const MINUTE = 60;
const MOMENT = 10;

const limited = <Name extends string>(
  name: Name,
  count: number,
  seconds: number,
) => ({ name, count, seconds }) satisfies LiveLimit;

/**
 * How often a person may send each message about calls, as `contracts/asyncapi.yaml` says it: the only place for it. What can be done over HTTP
 * too takes from the same limit there.
 */
export const CALL_LIMITS = {
  start: limited("CALL_START", 20, MINUTE),
  offer: limited("CALL_OFFER", 10, MINUTE),
  answer: limited("CALL_ANSWER", 20, MINUTE),
  candidate: limited("ICE_CANDIDATE_SEND", 200, MOMENT),
  reject: limited("CALL_REJECT", 30, MINUTE),
  hangUp: limited("CALL_HANG_UP", 30, MINUTE),
  shareScreen: limited("SCREEN_SHARING_SEND", 30, MOMENT),
} as const;
