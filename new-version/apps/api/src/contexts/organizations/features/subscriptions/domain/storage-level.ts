/** How full the storage is. */
export type StorageLevel = "NORMAL" | "NEARLY_FULL" | "FULL";

/** From 80 % on, and from 100 % on. */
const NEARLY_FULL = 0.8;
const RANK = { NORMAL: 0, NEARLY_FULL: 1, FULL: 2 } as const;

/** @param limit - `null`: unlimited. */
export function storageLevelOf(
  usedBytes: number,
  limit: number | null,
): StorageLevel {
  if (limit === null) return "NORMAL";
  if (usedBytes >= limit) return "FULL";
  return usedBytes >= limit * NEARLY_FULL ? "NEARLY_FULL" : "NORMAL";
}

/** Whether a line was crossed upwards since the last email. Going down is noted without one, so the next crossing counts again. */
export function isCrossed(warned: StorageLevel, level: StorageLevel): boolean {
  return RANK[level] > RANK[warned];
}
