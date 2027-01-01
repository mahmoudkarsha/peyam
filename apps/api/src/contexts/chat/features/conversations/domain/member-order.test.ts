import { describe, expect, it } from "vitest";
import { memberPageOf, type NamedMember, placeIn } from "./member-order.js";

const ID = "0192f4a1-0000-7000-8000-00000000000";
const member = (
  number: number,
  role: "ADMIN" | "MEMBER",
  name: string,
): NamedMember<string> => ({
  id: `${ID}${String(number)}`,
  place: placeIn(role, name),
  member: name,
});
const members = [
  member(1, "MEMBER", "Zara"),
  member(2, "MEMBER", "ali"),
  member(3, "ADMIN", "Yusuf"),
  member(4, "MEMBER", "Ali"),
];

describe("the members of a conversation", () => {
  it("are listed with the admins first, then by name", () => {
    const { items } = memberPageOf(members, 10);

    expect(items.map(({ member: name }) => name)).toEqual([
      "Yusuf",
      "ali",
      "Ali",
      "Zara",
    ]);
  });

  it("come one after the other through all pages", () => {
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = memberPageOf(members, 1, cursor);
      seen.push(...page.items.map(({ id }) => id));
      cursor = page.nextCursor;
    } while (cursor !== undefined);

    expect(seen).toEqual([`${ID}3`, `${ID}2`, `${ID}4`, `${ID}1`]);
  });

  it("have a cursor that is short enough, whatever their names are", () => {
    const long = [1, 2].map((number) =>
      member(number, "MEMBER", "\u{1F469}".repeat(100)),
    );

    expect(memberPageOf(long, 1).nextCursor?.length).toBeLessThan(500);
  });
});
