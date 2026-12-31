/** Half of a surrogate pair without its other half, such as an emoji that was cut in the middle. */
const LONE_SURROGATE =
  /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
const NUL = /\0/g;

/**
 * Makes a text storable: Postgres refuses NUL characters in `text` and `jsonb`, and halves of surrogate pairs in
 * `jsonb`. What people and other programs send can hold both.
 *
 * @returns The text without NUL characters, with U+FFFD in place of each lone surrogate.
 */
export function storableText(text: string): string {
  return text.replace(NUL, "").replace(LONE_SURROGATE, "\uFFFD");
}

/**
 * {@link storableText} for every string and object key in a JSON value. For each value from outside, before it is
 * written to a `jsonb` column.
 *
 * @returns A copy that Postgres accepts. Other objects, such as dates and instances of classes, are returned as
 * they are.
 */
export function storableJson<T>(value: T): T {
  if (typeof value === "string") return storableText(value) as T;
  if (Array.isArray(value))
    return value.map((item) => storableJson<unknown>(item)) as T;
  if (typeof value !== "object" || value === null) return value;
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      storableText(key),
      storableJson<unknown>(item),
    ]),
  ) as T;
}
