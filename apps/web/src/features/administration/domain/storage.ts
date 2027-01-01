/** How much of the plan's storage is used, from 0 to 100; `undefined` when the plan has no limit. */
export function storagePercent(
  usedBytes: number,
  limitBytes: number | undefined,
): number | undefined {
  if (limitBytes === undefined || limitBytes <= 0) return undefined;
  return Math.min(100, Math.round((usedBytes / limitBytes) * 100));
}
