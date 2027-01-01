import type { Language } from "../i18n/languages.ts";
import { formatNumber } from "./number.ts";

const STEP = 1024;
const UNITS = ["B", "KiB", "MiB", "GiB", "TiB"] as const;

/** One GiB, in which the limits of plans are typed. */
export const GIBIBYTE = STEP ** 3;

/**
 * The storage of a plan and what is used of it: "10 GiB". The plans count in steps of 1,024, and the unit says so, so that
 * a limit of ten is shown as ten.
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
