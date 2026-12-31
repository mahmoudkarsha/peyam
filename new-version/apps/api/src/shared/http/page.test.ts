import { describe, expect, it } from "vitest";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import {
  cursorOf,
  KeysetPageRequest,
  mapPage,
  pageOf,
  PageRequest,
  readCursor,
} from "./page.js";

const found = [{ id: "c" }, { id: "b" }, { id: "a" }];

describe("pageOf", () => {
  it("cuts the entry too many, and says where the next page starts", () => {
    expect(pageOf(found, 2)).toEqual({
      items: [{ id: "c" }, { id: "b" }],
      nextCursor: "b",
    });
  });

  it("has no next cursor on the last page", () => {
    expect(pageOf(found, 3)).toEqual({ items: found });
  });
});

describe("mapPage", () => {
  it("changes the entries and keeps the cursor", () => {
    expect(mapPage({ items: [1, 2], nextCursor: "b" }, String)).toEqual({
      items: ["1", "2"],
      nextCursor: "b",
    });
  });
});

const ID = "01890a5d-ac96-774b-bcce-b302099a8057";
const written = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

describe("cursorOf and readCursor", () => {
  it("gives back what went in", () => {
    const at = new Date("2026-12-25T10:20:30.123Z");

    expect(readCursor(cursorOf(at, ID), ["time", "id"])).toEqual([at, ID]);
    expect(readCursor(cursorOf('a "b", ü', ID), ["text", "id"])).toEqual([
      'a "b", ü',
      ID,
    ]);
    expect(pageOf(found, 1, ({ id }) => cursorOf(id)).nextCursor).toBe(
      cursorOf("c"),
    );
  });

  it.each([
    ["nothing", ""],
    ["no JSON", "%%%"],
    ["no list", written({ a: 1 })],
    ["too few values", written(["2026-12-25T10:20:30.123Z"])],
    ["an ID that is none", written(["2026-12-25T10:20:30.123Z", "1 or 1=1"])],
    ["a day that doesn't exist", written(["2026-02-30T10:20:30.123Z", ID])],
    ["a time written otherwise", written(["2026-12-25", ID])],
    ["an object for a value", written([{ $ne: null }, ID])],
  ])("refuses %s", (_name, cursor) => {
    expect(() => readCursor(cursor, ["time", "id"])).toThrow(
      expect.objectContaining({
        errors: [{ field: "cursor", code: "WRONG_FORMAT" }],
      }) as Error,
    );
  });

  it("refuses a text that the database can't store", () => {
    expect(() => readCursor(written(["a\0", ID]), ["text", "id"])).toThrow();
  });

  it("never makes a cursor that the contract doesn't allow", () => {
    expect(() => cursorOf("x".repeat(500), ID)).toThrow(/too long/);
  });
});

describe("the query of a list", () => {
  const wrong = (
    type: typeof PageRequest | typeof KeysetPageRequest,
    query: object,
  ) =>
    validateSync(plainToInstance(type, query)).map(({ property }) => property);

  it("takes only an ID, unless the list says that its cursor is its own", () => {
    const cursor = cursorOf("name", ID);

    expect(wrong(PageRequest, { cursor })).toEqual(["cursor"]);
    expect(wrong(KeysetPageRequest, { cursor })).toEqual([]);
    expect(wrong(KeysetPageRequest, { cursor: "x".repeat(501) })).toEqual([
      "cursor",
    ]);
    expect(wrong(KeysetPageRequest, { limit: "101" })).toEqual(["limit"]);
  });
});
