const START = "\u2068";
const END = "\u2069";

/**
 * Puts a name or an address between marks that nobody sees, so that it keeps its own direction inside a text of the other
 * one: the full stop of "Sahel Co." stays behind it in an Arabic sentence. A number needs none.
 */
export function isolate(value: unknown): string {
  const text = String(value);
  if (!/\p{L}/u.test(text) || text.startsWith(START)) return text;
  return `${START}${text}${END}`;
}

/** The platform's name inside a text. One in Latin letters stands there as if it were written there. */
export function platformNameInText(name: string): string {
  return /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(name)
    ? isolate(name)
    : name;
}
