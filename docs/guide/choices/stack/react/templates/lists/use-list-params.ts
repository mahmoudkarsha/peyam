import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router";
import * as z from "zod";

/**
 * What every list has in its address. A list adds its own filters with `.extend()`. A value that
 * makes no sense, such as one that somebody typed, counts as not there.
 */
export const listParams = z.object({
  search: z.string().optional().catch(undefined),
  /** The field to sort by, with `-` for descending (API-DES-04c). */
  sort: z.string().optional().catch(undefined),
  /** Where the page starts: `nextCursor` of the page before it. */
  cursor: z.string().optional().catch(undefined),
});

/** Changes some values in the address; `undefined` removes one. */
export type ChangeParams<Params> = (
  changes: Partial<Params>,
  options?: { replace?: boolean },
) => void;

/**
 * Keeps the filters, the order and the page of a list in the address, so reloading, "back" and
 * sharing the link work.
 *
 * @returns The values, and a function to change them. A change starts at the first page again.
 */
export function useListParams<Shape extends z.ZodObject>(
  schema: Shape,
): [z.output<Shape>, ChangeParams<z.output<Shape>>] {
  const [address, setAddress] = useSearchParams();
  const latest = useLatest(address.toString());
  const change: ChangeParams<z.output<Shape>> = (changes, options) => {
    const next = new URLSearchParams(latest.read());
    next.delete("cursor");
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || value === "") next.delete(key);
      else next.set(key, String(value));
    }
    latest.sent(next.toString());
    setAddress(next, {
      replace: options?.replace ?? false,
      preventScrollReset: true,
    });
  };
  return [schema.parse(Object.fromEntries(address)), change];
}

/**
 * The newest address, also while the page still shows an older one. A change that comes before the page is drawn again,
 * such as a search that was typed just before another filter, would undo the one before it.
 */
function useLatest(shown: string) {
  const waiting = useRef<string[]>([]);
  useEffect(() => {
    // Ours has arrived, or somebody else changed the address, such as "back": then ours don't count any more.
    const arrived = waiting.current.indexOf(shown);
    waiting.current = arrived === -1 ? [] : waiting.current.slice(arrived + 1);
  }, [shown]);
  return {
    read: () => waiting.current.at(-1) ?? shown,
    sent: (next: string) => {
      if (next !== waiting.current.at(-1)) waiting.current.push(next);
    },
  };
}
