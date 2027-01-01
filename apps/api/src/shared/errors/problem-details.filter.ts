import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from "@nestjs/common";
import { trace } from "@opentelemetry/api";
import type { Request, Response } from "express";
import { securityEvent } from "@/shared/security-events/security-events.js";
import { withoutSecrets } from "@/shared/telemetry/without-secrets.js";
import { DomainError } from "./domain-error.js";
import { ErrorCode, errorStatus, errorTitle } from "./generated/error-code.js";
import { RateLimitedError } from "./shared-errors.js";

const CODE_OF_STATUS: Readonly<Record<number, ErrorCode>> = {
  401: ErrorCode.UNAUTHENTICATED,
  403: ErrorCode.FORBIDDEN,
  404: ErrorCode.NOT_FOUND,
  413: ErrorCode.REQUEST_TOO_LARGE,
  429: ErrorCode.RATE_LIMITED,
};

/** How Postgres refuses the character NUL: as a parameter, in JSON, and in the text of a query, where MikroORM writes values. */
const UNSTORABLE = new Set(["22021", "22P05", "08P01"]);

/** Turns every error into a Problem Details answer (DES-ERR-06). */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const code = codeOf(error);
    const status = errorStatus[code];
    this.log(error, code, request);
    if (response.headersSent) return;
    if (error instanceof RateLimitedError)
      response.set("Retry-After", String(error.waitSeconds));
    response
      .status(status)
      .type("application/problem+json")
      .send(JSON.stringify(problemOf(error, code, request.path)));
  }

  private log(error: unknown, code: ErrorCode, request: Request): void {
    if (code === ErrorCode.INTERNAL_ERROR)
      this.logger.error({ err: error }, "a request failed unexpectedly");
    // `08P01` can also mean that something between us and the database is broken.
    if (isUnstorable(error))
      this.logger.warn({ err: error }, "the database refused a text");
    const isDenied =
      error instanceof DomainError
        ? error.isDenied
        : code === ErrorCode.FORBIDDEN;
    if (!isDenied) return;
    const { path: route } = (request.route ?? {}) as { path?: string };
    securityEvent("access_denied", {
      method: request.method,
      route,
      status: errorStatus[code],
    });
  }
}

/**
 * What the last event of a stream says when its work fails: the same as any other error answer (API-STR-03b). Logs the error.
 *
 * @param what - What failed, for the log.
 */
export function describeFailure(
  error: unknown,
  path: string,
  what = "a stream",
): object {
  const code = codeOf(error);
  if (code === ErrorCode.INTERNAL_ERROR)
    new Logger("Failures").error({ err: error }, `${what} failed unexpectedly`);
  return problemOf(error, code, path);
}

function codeOf(error: unknown): ErrorCode {
  if (error instanceof DomainError) return error.code;
  if (isUnstorable(error)) return ErrorCode.VALIDATION_FAILED;
  const status = statusOf(error);
  if (status === undefined || status >= 500) return ErrorCode.INTERNAL_ERROR;
  // What is left is a request that can't be read: broken JSON, or a compressed body.
  return CODE_OF_STATUS[status] ?? ErrorCode.VALIDATION_FAILED;
}

/** Only a caller sends such a text. Features clean what they take from elsewhere with `storableText`. */
function isUnstorable(error: unknown): boolean {
  const { code } = (error ?? {}) as { code?: unknown };
  return typeof code === "string" && UNSTORABLE.has(code);
}

/** Nest's own errors have a status, and those of Express's body parser too. */
function statusOf(error: unknown): number | undefined {
  if (error instanceof HttpException) return error.getStatus();
  const { status } = (error ?? {}) as { status?: unknown };
  return typeof status === "number" ? status : undefined;
}

/** The body of the answer (DES-ERR-05). Of an unexpected error it says only where to look: the ID of its trace. */
function problemOf(error: unknown, code: ErrorCode, path: string): object {
  const status = errorStatus[code];
  const traceId = trace.getActiveSpan()?.spanContext().traceId;
  return {
    ...(error instanceof DomainError
      ? { ...error.extensions, detail: error.message }
      : {}),
    type: "about:blank",
    title: errorTitle[code],
    status,
    code,
    instance: withoutSecrets(path),
    ...(status >= 500 && traceId !== undefined ? { traceId } : {}),
  };
}
