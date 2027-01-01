/** Characters that nobody sees, some of which turn the direction of the text around. */
const INVISIBLE =
  /[\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g;
const WHITE_SPACE = /[\s\p{Cc}]+/gu;
/** A dot in front of what could be the end of a web address. Mail programs turn "evil.example" into a link. */
const DOT_OF_AN_ADDRESS = /[.。．｡․](?=[^\s.]{2})(?!\d+(?:[^\p{L}\d/-]|$))/gu;
const QUOTES = /["“”„«»]/g;
const MAX_LENGTH = 60;

/**
 * A name that a customer wrote, for an email from us: one short line without a link. Otherwise anybody could send their own text to
 * strangers with our name on it.
 */
export function nameForMail(name: string): string {
  const line = name
    .replaceAll(INVISIBLE, "")
    .replaceAll(WHITE_SPACE, " ")
    .replaceAll(DOT_OF_AN_ADDRESS, ". ")
    .replaceAll(/:(?=\/)/g, ": ")
    .replaceAll(QUOTES, "'")
    .trim();
  if (line === "") return "unnamed";
  // oxlint-disable-next-line typescript/no-misused-spread -- an emoji cut into its parts is still no link
  const letters = [...line];
  return letters.length > MAX_LENGTH
    ? `${letters.slice(0, MAX_LENGTH).join("").trimEnd()}…`
    : line;
}
