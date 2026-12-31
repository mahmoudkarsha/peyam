import { setTimeout } from "node:timers/promises";

/**
 * No address of sign-up or of a password reset answers sooner than this after it started. What the app does for an address with an account
 * or an invitation differs from what it does for another one, and how long it takes would tell which it is. It is well above the time
 * that hashing a password twice takes.
 */
const ANSWER_AFTER_MS = 600;

/** Waits until an answer may be given to what started at this time. */
export async function answerNotBefore(startedAt: number): Promise<void> {
  await setTimeout(Math.max(0, startedAt + ANSWER_AFTER_MS - Date.now()));
}
