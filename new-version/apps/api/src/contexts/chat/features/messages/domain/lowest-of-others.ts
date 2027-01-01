/** How far somebody in a conversation is. */
export interface Progress {
  readonly userId: string;
  readonly deliveredNumber: number;
  readonly readNumber: number;
}

/** What all others have, as some of the members see it. */
export interface LowestOfOthers {
  readonly userIds: readonly string[];
  readonly deliveredToAllNumber: number;
  readonly readByAllNumber: number;
}

/**
 * The lowest numbers of all others, for each member. Everybody but the last one sees the same, so there are at most three groups, and each gets
 * one message.
 *
 * @param lastNumber - What somebody sees who is alone.
 */
export function lowestOfOthers(
  members: readonly Progress[],
  lastNumber: number,
): LowestOfOthers[] {
  const delivered = twoLowest(
    members.map(({ deliveredNumber }) => deliveredNumber),
    lastNumber,
  );
  const read = twoLowest(
    members.map(({ readNumber }) => readNumber),
    lastNumber,
  );
  const groups = new Map<string, LowestOfOthers>();
  for (const { userId, deliveredNumber, readNumber } of members) {
    const deliveredToAllNumber = without(deliveredNumber, delivered);
    const readByAllNumber = without(readNumber, read);
    const key = `${String(deliveredToAllNumber)}/${String(readByAllNumber)}`;
    const userIds = [...(groups.get(key)?.userIds ?? []), userId];
    groups.set(key, { userIds, deliveredToAllNumber, readByAllNumber });
  }
  return [...groups.values()];
}

type Two = readonly [lowest: number, second: number];

function twoLowest(numbers: readonly number[], alone: number): Two {
  const [lowest = alone, second = alone] = numbers.toSorted(
    (one, other) => one - other,
  );
  return [lowest, second];
}

/** Whoever is the last one sees the second lowest, because their own doesn't count. */
function without(own: number, [lowest, second]: Two): number {
  return own === lowest ? second : lowest;
}
