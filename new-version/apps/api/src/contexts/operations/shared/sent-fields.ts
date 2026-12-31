import { ValidationFailedError } from "@/shared/errors/shared-errors.js";

/**
 * The fields of a change that were sent. The object of a body has all fields of its class, the others undefined.
 *
 * @throws ValidationFailedError when nothing was sent.
 */
export function sentFields<Body extends object>(body: Body): Partial<Body> {
  const sent = Object.entries(body).filter(([, value]) => value !== undefined);
  if (sent.length === 0)
    throw new ValidationFailedError([{ field: "body", code: "REQUIRED" }]);
  return Object.fromEntries(sent) as Partial<Body>;
}
