import { ValidationPipe, type ValidationError } from "@nestjs/common";
import {
  type FieldError,
  type FieldErrorCode,
  ValidationFailedError,
} from "./shared-errors.js";

/** The names of class-validator, as the API's codes. Everything else is `WRONG_FORMAT`. */
const CODES: Readonly<Record<string, FieldErrorCode>> = {
  isNotEmpty: "REQUIRED",
  arrayNotEmpty: "REQUIRED",
  minLength: "TOO_SHORT",
  maxLength: "TOO_LONG",
  arrayMaxSize: "TOO_LONG",
  min: "TOO_SMALL",
  max: "TOO_LARGE",
  isIn: "NOT_ALLOWED",
  whitelistValidation: "UNKNOWN_FIELD",
};

/** Checks every request body and query, before a use case sees it (SEC-IO-01). */
export const validationPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: (problems) =>
    new ValidationFailedError(fieldErrorsOf(problems)),
});

/** One entry per wrong field, also for the fields inside other objects: `price.amount`. */
export function fieldErrorsOf(
  problems: readonly ValidationError[],
  parent = "",
): FieldError[] {
  return problems.flatMap((problem) => {
    const field = `${parent}${problem.property}`;
    if (problem.children !== undefined && problem.children.length > 0)
      return fieldErrorsOf(problem.children, `${field}.`);
    return [{ field, code: codeOf(problem) }];
  });
}

function codeOf({ value, constraints = {} }: ValidationError): FieldErrorCode {
  const names = Object.keys(constraints);
  if (names.includes("whitelistValidation")) return "UNKNOWN_FIELD";
  if (value === undefined || value === null || value === "") return "REQUIRED";
  // A wrong type breaks every other rule too, so it is the one that is said.
  if (names.some((name) => !(name in CODES))) return "WRONG_FORMAT";
  return CODES[names[0] ?? ""] ?? "WRONG_FORMAT";
}
