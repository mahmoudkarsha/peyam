import { APIError } from "better-auth/api";
import { DomainError } from "@/shared/errors/domain-error.js";
import {
  errorStatus,
  errorTitle,
} from "@/shared/errors/generated/error-code.js";
import { RateLimitedError } from "@/shared/errors/shared-errors.js";

/** Does work inside of Better Auth, which understands only errors of its own. Our refusals keep their code, status and fields. */
export async function inLibraryTerms<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof DomainError) throw toApiError(error);
    throw error;
  }
}

function toApiError(error: DomainError): APIError {
  const { code, message, extensions } = error;
  const headers =
    error instanceof RateLimitedError
      ? { "retry-after": String(error.waitSeconds) }
      : undefined;
  return new APIError(
    errorStatus[code] as ConstructorParameters<typeof APIError>[0],
    { ...extensions, code, message: errorTitle[code], detail: message },
    headers,
  );
}
