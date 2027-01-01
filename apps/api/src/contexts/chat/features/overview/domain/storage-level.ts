/** How full the storage is. */
export type StorageLevel = "NORMAL" | "NEARLY_FULL" | "FULL";

/** From 80 % on it is nearly full. */
const NEARLY_FULL = 0.8;

/** @param limitBytes - Undefined: there is no limit. */
export function storageLevelOf(
  usedBytes: number,
  limitBytes: number | undefined,
): StorageLevel {
  if (limitBytes === undefined) return "NORMAL";
  if (usedBytes >= limitBytes) return "FULL";
  return usedBytes >= limitBytes * NEARLY_FULL ? "NEARLY_FULL" : "NORMAL";
}
