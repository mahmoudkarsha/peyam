import { createAuthMiddleware, isAPIError } from "better-auth/api";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import { isLocale, localeOfHeader } from "@/shared/languages/locale.js";
import {
  accountKey,
  securityEvent,
} from "@/shared/security-events/security-events.js";
import { inLibraryTerms } from "./in-library-terms.js";
import type { LoginPathRequest, LoginPaths } from "./login-paths.js";
import { checkOf } from "./open-paths.js";
import type { PathGuard } from "./path-guard.js";
import { notThere, refusal } from "./refusal.js";
import type { SignUpDoor } from "./sign-up-door.js";

/** The shortest password (AUTHN-08a). */
export const MIN_PASSWORD_LENGTH = 12;
/** The longest one: hashing a longer one would only keep us busy. */
export const MAX_PASSWORD_LENGTH = 128;

/** What is asked before and after each request to Better Auth. */
export interface LoginHookParts {
  readonly guard: PathGuard;
  readonly door: SignUpDoor;
  readonly paths: LoginPaths;
  readonly securityEventsKey: string;
}

/** The hooks around every address of Better Auth. */
export function loginHooks(parts: LoginHookParts) {
  // What the hook before found out, for the one after it.
  const known = new WeakMap<Request, LoginPathRequest>();
  return {
    before: hookBefore(parts, known),
    after: hookAfter(parts, known),
  };
}

type Known = WeakMap<Request, LoginPathRequest>;

function hookBefore({ guard, door, paths }: LoginHookParts, known: Known) {
  return createAuthMiddleware(async (context) => {
    const { request, path } = context;
    if (request === undefined) return undefined; // our own code
    if (checkOf(path) === undefined) throw notThere();
    const asked: LoginPathRequest = {
      path,
      method: request.method,
      headers: request.headers,
      body: fieldsOf(context.body),
      query: fieldsOf(context.query),
      cookie: (name) => context.getCookie(name),
    };
    const redirect = await inLibraryTerms(async () => {
      await refuseEarly(asked, door);
      const caller = await guard.letIn(asked);
      const complete = { ...asked, ...caller };
      known.set(request, complete);
      return paths.runBefore(complete);
    });
    if (redirect !== undefined) throw context.redirect(redirect.redirectTo);
    return inLibraryTerms(async () =>
      Promise.resolve(forcedBy(path, known.get(request))),
    );
  });
}

/** What the caller can't choose, whatever they send. */
function forcedBy(path: string, asked: LoginPathRequest | undefined) {
  // Here and not when the account is made: the answer to an address that has one already must show the same language.
  if (path === "/sign-up/email" && asked !== undefined)
    return { context: { body: { locale: localeOfSignUp(asked) } } };
  // It would let this browser in without the second factor for 30 days, and longer with each login.
  if (path.startsWith("/two-factor/verify-"))
    return { context: { body: { trustDevice: false } } };
  // Whoever chose the temporary password knows it, and may be logged in with it.
  if (path === "/change-password" && asked?.hasTemporaryPassword === true)
    return { context: { body: { revokeOtherSessions: true } } };
  return undefined;
}

function hookAfter(
  { guard, paths, securityEventsKey }: LoginHookParts,
  known: Known,
) {
  return createAuthMiddleware(async (context) => {
    const { returned, authCookies } = context.context;
    const status = isAPIError(returned) ? returned.statusCode : 200;
    if (status === 401)
      logFailedLogin(context.path, context.body, securityEventsKey);
    const asked = context.request && known.get(context.request);
    if (asked === undefined) return undefined;
    await inLibraryTerms(async () =>
      paths.runAfter(asked, {
        isOk: status < 400,
        body: isAPIError(returned) ? returned.body : returned,
        setCookie: (name, value, maxAge) => {
          const { attributes } = authCookies.sessionToken;
          context.setCookie(name, value, { ...attributes, maxAge });
        },
      }),
    );
    return asked.path === "/organization/list" && Array.isArray(returned)
      ? context.json(await guard.withoutDeleted(returned))
      : undefined;
  });
}

/** What is refused before Better Auth starts to work on it. */
async function refuseEarly(
  { path, headers, body }: LoginPathRequest,
  door: SignUpDoor,
): Promise<void> {
  const { email, password } = body;
  // Later, in the database rule, Better Auth would turn this refusal into "look into your emails". What it refuses itself, it explains better.
  if (path === "/sign-up/email" && isAddress(email) && isPassword(password))
    await door.refuseClosed(email, headers);
  // A temporary password can't be chosen again (OPS-CUST-02c).
  if (
    path === "/change-password" &&
    body["newPassword"] === body["currentPassword"]
  )
    throw refusal(ErrorCode.SAME_PASSWORD, "Choose a new password");
}

/** The language that they chose, or else the one of their browser or phone. @throws ValidationFailedError for one that we don't have. */
function localeOfSignUp({ body, headers }: LoginPathRequest) {
  const { locale } = body;
  if (locale === undefined)
    return localeOfHeader(headers.get("accept-language"));
  if (isLocale(locale)) return locale;
  throw new ValidationFailedError([{ field: "locale", code: "NOT_ALLOWED" }]);
}

/** Logs every login that failed (SEC-EVENT-03). */
function logFailedLogin(path: string, body: unknown, key: string): void {
  if (!path.startsWith("/sign-in/") && !path.startsWith("/two-factor/verify-"))
    return;
  const { email } = fieldsOf(body);
  securityEvent("login_failed", { account: accountKey(email, key) });
}

function isAddress(email: unknown): email is string {
  return typeof email === "string" && email.includes("@");
}

/** Whether the library takes it as a new password. */
export function isPassword(password: unknown): boolean {
  return (
    typeof password === "string" &&
    password.length >= MIN_PASSWORD_LENGTH &&
    password.length <= MAX_PASSWORD_LENGTH
  );
}

function fieldsOf(values: unknown): Readonly<Record<string, unknown>> {
  return typeof values === "object" && values !== null
    ? (values as Record<string, unknown>)
    : {};
}
