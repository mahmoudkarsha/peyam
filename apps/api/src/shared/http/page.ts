import { Type } from "class-transformer";
import {
  IsInt,
  IsOptional,
  IsString,
  isISO8601,
  isUUID,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import { storableText } from "@/shared/storable-text/storable-text.js";

/** The longest cursor, as the contract says. */
const MAX_CURSOR = 500;

class PageSize {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}

/** Which part of a list somebody wants (API-DES-04), when the list is in the order of its IDs. */
export class PageRequest extends PageSize {
  /** The last ID of the page before. */
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

/** The same for a list in another order: its cursor is made with `cursorOf`, and must be read with `readCursor`. */
export class KeysetPageRequest extends PageSize {
  @IsOptional()
  @IsString()
  @MaxLength(MAX_CURSOR)
  cursor?: string;
}

/** What a value of a cursor is. */
export type CursorPart = "time" | "text" | "id";

type CursorValues<Parts extends readonly CursorPart[]> = {
  -readonly [Index in keyof Parts]: Parts[Index] extends "time" ? Date : string;
};

/**
 * The cursor for a list in the order of several values, such as a time and an ID. The last one is an ID, so that no two
 * entries are at the same place. A time keeps milliseconds: its column is `timestamptz(3)`, or entries are lost
 * between two pages.
 *
 * @throws Error when it is longer than the contract allows: for a long name, take the ID alone and look the name up.
 */
export function cursorOf(...values: readonly (Date | string)[]): string {
  const written = values.map((value) =>
    value instanceof Date ? value.toISOString() : value,
  );
  const cursor = Buffer.from(JSON.stringify(written)).toString("base64url");
  if (cursor.length > MAX_CURSOR) throw new Error("The cursor is too long");
  return cursor;
}

/**
 * Reads a cursor that a caller sends back. Anybody can write one, so every value is checked against what it must be.
 * Give the values to a query only as parameters.
 *
 * @throws ValidationFailedError when it is not a cursor of these parts.
 */
export function readCursor<const Parts extends readonly CursorPart[]>(
  cursor: string,
  parts: Parts,
): CursorValues<Parts> {
  const values = listIn(cursor);
  if (values.length !== parts.length) throw wrongCursor();
  return parts.map((part, index) =>
    valueOf(part, values[index]),
  ) as CursorValues<Parts>;
}

function listIn(cursor: string): unknown[] {
  try {
    const list: unknown = JSON.parse(
      Buffer.from(cursor, "base64url").toString("utf8"),
    );
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function valueOf(part: CursorPart, value: unknown): Date | string {
  if (typeof value !== "string") throw wrongCursor();
  if (part === "id" && isUUID(value)) return value;
  // A text that the database can't store can't be in it, and would fail the query.
  if (part === "text" && storableText(value) === value) return value;
  if (part === "time" && isISO8601(value, { strict: true })) {
    const time = new Date(value);
    // Only as `cursorOf` writes it.
    if (!Number.isNaN(time.getTime()) && time.toISOString() === value)
      return time;
  }
  throw wrongCursor();
}

function wrongCursor(): ValidationFailedError {
  return new ValidationFailedError([{ field: "cursor", code: "WRONG_FORMAT" }]);
}

/** One part of a list. */
export interface Page<Item> {
  items: Item[];
  /** Missing on the last page. */
  nextCursor?: string;
}

/**
 * Cuts a list that was read with one entry too many, which only says whether there is a next page.
 *
 * @param cursorFor - For a list in another order than that of the IDs.
 */
export function pageOf<Item extends { id: string }>(
  found: readonly Item[],
  limit: number,
  cursorFor: (last: Item) => string = (last) => last.id,
): Page<Item> {
  const items = found.slice(0, limit);
  const last = items.at(-1);
  return found.length > limit && last !== undefined
    ? { items, nextCursor: cursorFor(last) }
    : { items };
}

/** The same page, with every entry changed. */
export function mapPage<From, To>(
  { items, ...rest }: Page<From>,
  change: (item: From) => To,
): Page<To> {
  return { ...rest, items: items.map(change) };
}
