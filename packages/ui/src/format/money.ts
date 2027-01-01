/*
 * Money as the API has it: a whole number of the smallest unit of a currency, so `1999` euros are 19.99. Everything here works
 * on the digits of the text, and never with a floating number.
 */

/** How many digits of the currency stand behind the point: 2 for euros. */
export function currencyDigits(currency: string): number {
  return (
    new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).resolvedOptions().maximumFractionDigits ?? 2
  );
}

/** `1999` of `EUR` is "19.99". */
export function toDecimal(amountMinor: number, currency: string): string {
  const digits = currencyDigits(currency);
  const text = String(amountMinor).padStart(digits + 1, "0");
  if (digits === 0) return text;
  return `${text.slice(0, -digits)}.${text.slice(-digits)}`;
}

/**
 * What somebody typed, in the smallest unit: "19,9" euros are 1990. A comma or a point separates the fraction, and there
 * are no separators of thousands.
 *
 * @returns `undefined` for what is no amount of this currency.
 */
export function toMinor(text: string, currency: string): number | undefined {
  const digits = currencyDigits(currency);
  const parts = /^(\d{1,13})(?:[.,](\d*))?$/.exec(text.trim());
  if (!parts) return undefined;
  const [, whole = "", fraction = ""] = parts;
  if (fraction.length > digits) return undefined;
  const minor = Number(`${whole}${fraction.padEnd(digits, "0")}`);
  return Number.isSafeInteger(minor) ? minor : undefined;
}
