/** In how many columns so many people stand: on a phone, and from a tablet on. */
export function columnsFor(people: number): {
  narrow: 1 | 2;
  wide: 1 | 2 | 3 | 4;
} {
  if (people <= 1) return { narrow: 1, wide: 1 };
  if (people === 2) return { narrow: 1, wide: 2 };
  if (people <= 4) return { narrow: 2, wide: 2 };
  if (people <= 9) return { narrow: 2, wide: 3 };
  return { narrow: 2, wide: 4 };
}

/** The places of the small window, in the order in which a button moves it. */
export const CORNERS = [
  "top-end",
  "bottom-end",
  "bottom-start",
  "top-start",
] as const;

/** One of {@link CORNERS}. */
export type Corner = (typeof CORNERS)[number];

/** The next corner, around the page. */
export function nextCorner(corner: Corner): Corner {
  return CORNERS[(CORNERS.indexOf(corner) + 1) % CORNERS.length] ?? "top-end";
}
