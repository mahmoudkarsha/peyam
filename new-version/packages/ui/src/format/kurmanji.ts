/*
 * Kurmanji in Latin letters. Browsers don't know it: Chromium writes English dates for `ku` (tried with Chromium 161, 2026-12-31), and
 * libraries take `ku` for Sorani in Arabic letters. So the words are here, once for all apps, and every browser shows the same.
 */

const WEEKDAYS = [
  "Yekşem",
  "Duşem",
  "Sêşem",
  "Çarşem",
  "Pêncşem",
  "În",
  "Şemî",
];
const MONTHS = [
  "Kanûna paşîn",
  "Sibat",
  "Adar",
  "Nîsan",
  "Gulan",
  "Hezîran",
  "Tîrmeh",
  "Tebax",
  "Îlon",
  "Çiriya pêşîn",
  "Çiriya paşîn",
  "Kanûna pêşîn",
];
const SHORT_MONTHS = [
  "Kan",
  "Sib",
  "Ada",
  "Nîs",
  "Gul",
  "Hez",
  "Tîr",
  "Teb",
  "Îlo",
  "Çpê",
  "Çpa",
  "Kpê",
];

/** A day as numbers: the month from 1 to 12, the weekday from 0, which is Sunday. */
export interface DayParts {
  day: number;
  month: number;
  year: number;
  weekday: number;
}

/** "Çarşem". */
export function kurmanjiWeekday({ weekday }: DayParts): string {
  return WEEKDAYS[weekday] ?? "";
}

/** "Çarşem, 30 Îlon 2026", "30 Îlo 2026", or "30 Îlo" without the year. */
export function kurmanjiDay(
  { day, month, year, weekday }: DayParts,
  style: "short" | "medium" | "full",
): string {
  const short = `${String(day)} ${SHORT_MONTHS[month - 1] ?? ""}`;
  if (style === "short") return short;
  if (style === "medium") return `${short} ${String(year)}`;
  return `${WEEKDAYS[weekday] ?? ""}, ${String(day)} ${MONTHS[month - 1] ?? ""} ${String(year)}`;
}

/** The units in which times are told, as `Intl.RelativeTimeFormat` names them. */
export type RelativeUnit = "minute" | "hour" | "day" | "month" | "year";

/** One of something, and several of it, as they stand after "berî". */
const UNITS: Record<RelativeUnit, [string, string]> = {
  minute: ["deqeyekê", "deqeyan"],
  hour: ["saetekê", "saetan"],
  day: ["rojekê", "rojan"],
  month: ["mehekê", "mehan"],
  year: ["salekê", "salan"],
};

/** "berî 5 deqeyan", "di 2 rojan de", "duh". */
export function kurmanjiRelative(value: number, unit: RelativeUnit): string {
  if (unit === "day" && value === 0) return "îro";
  if (unit === "day" && value === -1) return "duh";
  if (unit === "day" && value === 1) return "sibê";
  const count = Math.abs(value);
  const [one, several] = UNITS[unit];
  const amount = count === 1 ? one : `${String(count)} ${several}`;
  return value > 0 ? `di ${amount} de` : `berî ${amount}`;
}
