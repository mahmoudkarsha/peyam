import type { PersonCaller } from "@/shared/authentication/caller.js";

/** The `Idempotency-Key` of this person: two people can choose the same one. */
export function ownKey(
  { id }: PersonCaller,
  key: string | undefined,
): string | undefined {
  return key === undefined ? undefined : `${id}:${key}`;
}
