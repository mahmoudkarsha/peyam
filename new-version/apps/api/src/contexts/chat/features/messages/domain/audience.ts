import type { StoredMessage } from "../../../shared/message.js";

/** Somebody in the conversation of a message. */
export interface Reader {
  readonly userId: string;
  /** The newest message when they joined. */
  readonly joinedNumber: number;
}

/** Who gets a message, and who gets it without what it quotes, because that is from before they joined. */
export interface Audience {
  readonly whole: readonly string[];
  readonly withoutQuote: readonly string[];
}

/** Nobody hears of a message from before they joined, and nobody reads one in a quote. */
export function audienceOf(
  readers: readonly Reader[],
  { number, quote }: StoredMessage,
): Audience {
  const mayRead = readers.filter(({ joinedNumber }) => joinedNumber < number);
  const quoted = quote?.number ?? number;
  const ids = (isWhole: boolean) =>
    mayRead
      .filter(({ joinedNumber }) => joinedNumber < quoted === isWhole)
      .map(({ userId }) => userId);
  return { whole: ids(true), withoutQuote: ids(false) };
}

/**
 * Whether everybody in the conversation may read all of it.
 *
 * @param newestMemberNumber - The newest message when the last of them joined.
 */
export function isForEverybody(
  { number, quote }: StoredMessage,
  newestMemberNumber: number,
): boolean {
  return newestMemberNumber < Math.min(number, quote?.number ?? number);
}
