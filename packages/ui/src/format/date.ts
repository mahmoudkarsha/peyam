import type { Language } from "../i18n/languages.ts";
import {
  type DayParts,
  kurmanjiDay,
  kurmanjiRelative,
  kurmanjiWeekday,
  type RelativeUnit,
} from "./kurmanji.ts";

/*
 * Dates and times as people read them. The API sends a moment as "2026-09-30T14:05:00Z", and a day without a time, such as the end of a
 * plan, as "2026-09-30". Kurmanji has its own words, because browsers don't know them.
 */

/** How much of a day is shown: "30 Sept", "30 Sept 2026" or "Wednesday, 30 September 2026". */
export type DayStyle = "short" | "medium" | "full";

/** What the functions need to know about the reader. */
export interface DateOptions {
  language: Language;
  /** The zone of the reader. Without it, the one of their device. */
  timeZone?: string | undefined;
}

/** English writes the day first, and Arabic takes the same digits as the other languages. */
export const LOCALES: Record<Exclude<Language, "ku">, string> = {
  ar: "ar-u-nu-latn",
  tr: "tr",
  en: "en-GB",
};

const STYLES: Record<DayStyle, Intl.DateTimeFormatOptions> = {
  short: { day: "numeric", month: "short" },
  medium: { day: "numeric", month: "short", year: "numeric" },
  full: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
};

const formats = new Map<string, Intl.DateTimeFormat>();

/** Making a format is slow, and a list needs the same one for every row. */
function formatOf(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale} ${JSON.stringify(options)}`;
  const known = formats.get(key) ?? new Intl.DateTimeFormat(locale, options);
  formats.set(key, known);
  return known;
}

/** The day of a moment. */
export function formatDate(
  moment: string | Date,
  style: DayStyle,
  { language, timeZone }: DateOptions,
): string {
  const date = new Date(moment);
  if (language === "ku") return kurmanjiDay(partsOf(date, timeZone), style);
  return formatOf(LOCALES[language], { ...STYLES[style], timeZone }).format(
    date,
  );
}

/** The name of the day in the week, for one of the last few days: "Wed". */
export function formatWeekday(
  moment: string | Date,
  { language, timeZone }: DateOptions,
): string {
  const date = new Date(moment);
  if (language === "ku") return kurmanjiWeekday(partsOf(date, timeZone));
  return formatOf(LOCALES[language], { weekday: "short", timeZone }).format(
    date,
  );
}

/** A day without a time, "2026-09-30". It is the same day everywhere, so no zone may move it. */
export function formatDay(
  day: string,
  style: DayStyle,
  language: Language,
): string {
  return formatDate(`${day}T00:00:00Z`, style, { language, timeZone: "UTC" });
}

/** The time of a moment: "14:05". All languages have 24 hours. */
export function formatTime(
  moment: string | Date,
  { language, timeZone }: DateOptions,
): string {
  const locale = language === "ku" ? LOCALES.en : LOCALES[language];
  return formatOf(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(new Date(moment));
}

/** Day and time: "30 Sept 2026, 14:05". */
export function formatDateTime(
  moment: string | Date,
  options: DateOptions,
): string {
  const separator = options.language === "ar" ? "، " : ", ";
  return `${formatDate(moment, "medium", options)}${separator}${formatTime(moment, options)}`;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** From which age a unit is taken. A month and a year are as long as they are on average. */
const UNITS: readonly [RelativeUnit, number][] = [
  ["year", 365.25 * DAY],
  ["month", 30.44 * DAY],
  ["day", DAY],
  ["hour", HOUR],
  ["minute", MINUTE],
];

/** How long ago a moment was, or how soon it is: "5 minutes ago". Less than a minute is "now". */
export function formatRelative(
  moment: string | Date,
  language: Language,
  now: Date = new Date(),
): string {
  const distance = new Date(moment).getTime() - now.getTime();
  const found = UNITS.find(([, size]) => Math.abs(distance) >= size);
  if (found === undefined) return nowIn(language);
  const [unit, size] = found;
  const value = Math.trunc(distance / size);
  if (language === "ku") return kurmanjiRelative(value, unit);
  return new Intl.RelativeTimeFormat(LOCALES[language], {
    numeric: "auto",
  }).format(value, unit);
}

function nowIn(language: Language): string {
  if (language === "ku") return "niha";
  return new Intl.RelativeTimeFormat(LOCALES[language], {
    numeric: "auto",
  }).format(0, "second");
}

/** The day of a moment as numbers, in the zone of the reader. */
function partsOf(date: Date, timeZone: string | undefined): DayParts {
  const parts = formatOf("en-US", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    timeZone,
  }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  const [day, month, year] = [read("day"), read("month"), read("year")];
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return { day, month, year, weekday };
}
