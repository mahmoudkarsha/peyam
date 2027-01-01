import type { Language } from "../i18n/languages.ts";
import { LOCALES } from "./date.ts";

/** Browsers don't know Kurmanji. Its numbers look like the Turkish ones: 1.234,5. */
const localeOf = (language: Language) =>
  language === "ku" ? LOCALES.tr : LOCALES[language];

/** A number with the marks of the language: "1,234.5". */
export function formatNumber(
  value: number,
  language: Language,
  options: Intl.NumberFormatOptions = {},
): string {
  return new Intl.NumberFormat(localeOf(language), options).format(value);
}

/**
 * An amount of money: "$1,250.50". The API sends it as a text, and it stays one, so that nothing is lost on the way.
 *
 * @param amount - A decimal number: `"1250.50"`.
 * @param currency - The code of the currency: `"USD"`.
 */
export function formatMoney(
  amount: string,
  currency: string,
  language: Language,
): string {
  return new Intl.NumberFormat(localeOf(language), {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
  }).format(amount as Intl.StringNumericLiteral);
}

const SIZES = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"] as const;

/** The size of a file or a storage: "2.4 MB". */
export function formatBytes(bytes: number, language: Language): string {
  let size = 0;
  let value = bytes;
  while (value >= 1000 && size < SIZES.length - 1) {
    value /= 1000;
    size += 1;
  }
  return formatNumber(value, language, {
    style: "unit",
    unit: SIZES[size] ?? "byte",
    unitDisplay: size === 0 ? "long" : "short",
    maximumFractionDigits: value < 10 && size > 0 ? 1 : 0,
  });
}
