import { MIN_HANDLE } from "../../../shared/handle-format.js";

/** Leaves room for a number behind it. */
const MAX_FROM_ADDRESS = 24;

/** Two handles with the same key are the same: upper and lower case don't count. */
export function keyOf(handle: string): string {
  return handle.toLowerCase();
}

/** The first handle of somebody, from the part of their email address before the `@`. */
export function handleOfAddress(email: string): string {
  const [name = ""] = email.split("@", 1);
  const allowed = name.replaceAll(/[^\p{L}\p{N}._-]/gu, "");
  // oxlint-disable-next-line typescript/no-misused-spread -- cutting between two letters is what is wanted here
  const short = [...allowed].slice(0, MAX_FROM_ADDRESS).join("");
  return short.length < MIN_HANDLE ? `user${short}` : short;
}

/**
 * The handle itself, or with the first number behind it that nobody has: `mia`, `mia2`, `mia3`.
 *
 * @param taken - The keys of the handles that begin like it.
 */
export function firstFree(handle: string, taken: ReadonlySet<string>): string {
  if (!taken.has(keyOf(handle))) return handle;
  let number = 2;
  while (taken.has(keyOf(`${handle}${String(number)}`))) number += 1;
  return `${handle}${String(number)}`;
}
