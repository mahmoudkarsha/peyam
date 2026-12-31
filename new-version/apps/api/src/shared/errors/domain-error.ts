import type { ErrorCode } from "./generated/error-code.js";

/** What only the log gets to know. */
export interface DomainErrorOptions extends ErrorOptions {
  /** The thing exists, but isn't theirs (SEC-EVENT-03a). The answer never says so. */
  isDenied?: boolean;
}

/** An expected failure, with its code from `contracts/errors.yaml` (DES-ERR-01). */
export abstract class DomainError extends Error {
  readonly code: ErrorCode;
  readonly isDenied: boolean;

  constructor(
    code: ErrorCode,
    message: string,
    { isDenied = false, ...options }: DomainErrorOptions = {},
  ) {
    super(message, options);
    this.name = new.target.name;
    this.code = code;
    this.isDenied = isDenied;
  }

  /** What the answer has besides the usual fields, as the contract of this error says: `{ errors: […] }`. */
  get extensions(): Readonly<Record<string, unknown>> {
    return {};
  }
}
