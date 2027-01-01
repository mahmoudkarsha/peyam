import type { Language } from "../i18n/languages.ts";
import { formatNumber } from "./number.ts";

const STEP = 1024;
const UNITS = ["B", "KiB", "MiB", "GiB", "TiB"] as const;

/** One GiB, in which the limits of plans are typed. */
export const GIBIBYTE = STEP ** 3;

/**
 * The size of a file, a storage or a limit: "10 GiB". Everything counts in steps of 1,024, as the limits of plans and of
 * uploads do, and the unit says so: a limit of ten is shown as ten, and what is compared with it is counted the same way.
 * In an app it is `useFormat().bytes`.
 */
export function formatStorage(bytes: number, language: Language): string {
  let size = 0;
  let value = bytes;
  while (value >= STEP && size < UNITS.length - 1) {
    value /= STEP;
    size += 1;
  }
  const number = formatNumber(value, language, { maximumFractionDigits: 1 });
  return `${number} ${UNITS[size] ?? "B"}`;
}
