import {
  type FieldError,
  ValidationFailedError,
} from "@/shared/errors/shared-errors.js";
import { type LimitName, LIMITS } from "@/shared/operator-settings/limits.js";

/** What a super admin sends. `null` goes back to the default. */
export type LimitChanges = Readonly<Partial<Record<LimitName, number | null>>>;

/** One change that makes a difference. */
export interface LimitChange {
  readonly name: LimitName;
  readonly to: number | null;
}

/**
 * The changes that make a difference to what is stored.
 *
 * @throws ValidationFailedError with every value that is outside of its limits.
 */
export function limitChanges(
  sent: LimitChanges,
  stored: Readonly<Partial<Record<LimitName, number>>>,
): LimitChange[] {
  const names = Object.keys(sent) as LimitName[];
  const wrong = names.flatMap((name) => problemWith(name, sent[name] ?? null));
  if (wrong.length > 0) throw new ValidationFailedError(wrong);
  return names
    .map((name) => ({ name, to: sent[name] ?? null }))
    .filter(({ name, to }) => to !== (stored[name] ?? null));
}

function problemWith(name: LimitName, value: number | null): FieldError[] {
  if (value === null) return [];
  const { minimum, maximum } = LIMITS[name];
  if (value < minimum) return [{ field: name, code: "TOO_SMALL" }];
  if (value > maximum) return [{ field: name, code: "TOO_LARGE" }];
  return [];
}
