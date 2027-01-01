import { isISO8601 } from "class-validator";

/** For `@Transform`: a date and time of ISO 8601 becomes a `Date`. Anything else stays as it is, and `IsDate` refuses it. */
export function toTime({ value }: { value: unknown }): unknown {
  return typeof value === "string" &&
    value.includes("T") &&
    isISO8601(value, { strict: true })
    ? new Date(value)
    : value;
}
