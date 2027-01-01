import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac } from "node:crypto";
import { Logger } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";

const EVENTS = {
  login_failed: ["log", "login failed"],
  account_guessed: ["warn", "somebody guesses the password of an account"],
  confirmation_failed: ["warn", "a confirmation with password and code failed"],
  rate_limited: ["log", "too many requests"],
  access_denied: ["warn", "access denied"],
} as const;

/** What is known about the request that is being answered. */
export interface RequestContext {
  clientAddress?: string | undefined;
  /** Whether the request is one of the operations console. */
  inConsole?: boolean;
  userId?: string;
  organizationId?: string | undefined;
}

const logger = new Logger("SecurityEvents");
const callers = new AsyncLocalStorage<RequestContext>();

/** Logs what only the app can see of an attack (SEC-EVENT-01). Never give it a typed name, a password or a token. */
export function securityEvent(
  name: keyof typeof EVENTS,
  fields: Record<string, unknown> = {},
): void {
  const [level, message] = EVENTS[name];
  const { inConsole: _, ...caller } = callers.getStore() ?? {};
  logger[level](
    { "event.name": `security.${name}`, ...caller, ...fields },
    message,
  );
}

/** Adds who is calling to every later event of this request. The guard calls it after it has checked the login. */
export function rememberCaller(caller: RequestContext): void {
  Object.assign(callers.getStore() ?? {}, caller);
}

/**
 * Does work that no request asked for, such as a job, in the name of somebody: the audit log then says who acts, as they do
 * for a request.
 */
export async function actingAs<Result>(
  caller: RequestContext,
  work: () => Promise<Result>,
): Promise<Result> {
  return callers.run({ ...caller }, work);
}

/** What is known about the request that the calling code works for. Undefined in a script, and in a job that acts for nobody (`actingAs`). */
export function requestContext(): Readonly<RequestContext> | undefined {
  return callers.getStore();
}

/** An account without its name: the same address always gives the same text (SEC-EVENT-02c). */
export function accountKey(email: unknown, key: string): string | undefined {
  if (typeof email !== "string") return undefined;
  return createHmac("sha256", key)
    .update(email.trim().toLowerCase())
    .digest("hex")
    .slice(0, 16);
}

/** Runs before everything else, also before Better Auth, so it sees every answer. */
export function watchAnswers(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const context = {
    clientAddress: request.ip,
    inConsole: isOfConsole(request.path),
  };
  callers.run(context, () => {
    response.on("finish", () => {
      if (response.statusCode === 429)
        securityEvent("rate_limited", { method: request.method });
    });
    next();
  });
}

/** Only super admins get through to these. Express finds a route also with other capital letters. */
function isOfConsole(path: string): boolean {
  const asked = `${path.toLowerCase()}/`;
  return ["/v1/operations/", "/api/auth/admin/"].some((start) =>
    asked.startsWith(start),
  );
}
