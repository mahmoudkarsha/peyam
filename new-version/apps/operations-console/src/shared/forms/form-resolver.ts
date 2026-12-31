import { zodResolver } from "@hookform/resolvers/zod";
import type { FieldValues, Resolver } from "react-hook-form";
import type * as z from "zod";

/** What Zod tells about a value that is wrong. */
type Issue = Parameters<z.core.$ZodErrorMap>[0];

/**
 * Checks a form with a Zod schema. Inputs that the user left empty count as missing, and the
 * message of every error is one of the API's codes for fields (API-ERR-03), such as `TOO_LONG`.
 */
export function formResolver<Input extends FieldValues, Output>(
  schema: z.ZodType<Output, Input>,
): Resolver<Input, unknown, Output> {
  const check = zodResolver<Input, unknown, Output>(schema, {
    error: fieldErrorCode,
  });
  return (values, context, options) =>
    check(withoutEmpty(values) as Input, context, options);
}

/** An empty text input holds "", and an empty number input holds NaN: both mean "nothing". */
function withoutEmpty(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutEmpty);
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, entry]) => !isEmpty(entry))
      .map(([key, entry]) => [key, withoutEmpty(entry)]),
  );
}

function isEmpty(value: unknown): boolean {
  return (
    value === null ||
    Number.isNaN(value) ||
    (typeof value === "string" && value.trim() === "")
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

function fieldErrorCode(issue: Issue): string {
  const { input } = issue;
  if (input === undefined || (Array.isArray(input) && input.length === 0)) {
    return "REQUIRED";
  }
  switch (issue.code) {
    case "too_small":
      return hasLength(input) ? "TOO_SHORT" : "TOO_SMALL";
    case "too_big":
      return hasLength(input) ? "TOO_LONG" : "TOO_LARGE";
    case "invalid_value":
      return "NOT_ALLOWED";
    case "unrecognized_keys":
      return "UNKNOWN_FIELD";
    default:
      return "WRONG_FORMAT";
  }
}

function hasLength(input: unknown): boolean {
  return typeof input === "string" || Array.isArray(input);
}
