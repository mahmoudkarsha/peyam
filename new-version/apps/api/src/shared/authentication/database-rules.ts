import type { BetterAuthOptions } from "better-auth";
import type { Pool } from "pg";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import { inLibraryTerms } from "./in-library-terms.js";
import type { LoginChanges } from "./login-changes.js";
import { refusal, RefusedCallerError } from "./refusal.js";
import type { SignUpDoor } from "./sign-up-door.js";
import type { SignUps } from "./sign-ups.js";
import { isOn } from "./switches.js";

type DatabaseHooks = NonNullable<BetterAuthOptions["databaseHooks"]>;
type Creating = NonNullable<
  NonNullable<NonNullable<DatabaseHooks["user"]>["create"]>["before"]
>;
type Context = Parameters<Creating>[1];

/** What the rules need. */
export interface DatabaseRuleParts {
  readonly pool: Pool;
  readonly door: SignUpDoor;
  readonly signUps: SignUps;
  readonly changes: LoginChanges;
}

/** Rules that hold for every way to sign up and to log in, also for ways that are added later (OPS-SWITCH-02a). */
export function databaseRules(parts: DatabaseRuleParts): DatabaseHooks {
  const { pool, door, signUps, changes } = parts;
  return {
    user: {
      create: {
        before: async (user, context) =>
          inLibraryTerms(async () => {
            await enter(door, user, context);
            return { data: user };
          }),
        after: async ({ id, email }) => {
          await signUps.tellCreated({ id, email });
        },
      },
    },
    session: {
      create: {
        before: async (session, context) =>
          inLibraryTerms(async () => {
            const { userId } = session;
            const user =
              await context?.context.internalAdapter.findUserById(userId);
            await refuseLogin(pool, user ?? {}, context?.path);
            const activeOrganizationId = activeUntilNow(userId, context);
            return activeOrganizationId === undefined
              ? undefined
              : { data: { ...session, activeOrganizationId } };
          }),
        after: async ({ id, userId }, context) => {
          await rememberFirstLogin(pool, userId);
          await noteSecondStep(pool, { id, userId }, context);
        },
      },
      ...tellingChanges(changes),
    },
    account: {
      update: {
        after: async ({ password, userId }, context) => {
          if (password)
            await context?.context.internalAdapter.updateUser(userId, {
              mustChangePassword: false,
            });
        },
      },
    },
  };
}

/** For whoever has to know at once that a login ended, or works in another organization. */
function tellingChanges(
  changes: LoginChanges,
): Pick<NonNullable<DatabaseHooks["session"]>, "update" | "delete"> {
  return {
    update: {
      // Another login can be ended by the same request, such as where one device is allowed. Who ends it says why.
      after: async ({ id, userId }) => changes.tell({ userId, sessionId: id }),
    },
    delete: {
      after: async ({ id, userId }, context) =>
        changes.tell({
          userId,
          ...(isRenewed(id, context) && { renewedSessionId: id }),
        }),
    },
  };
}

/** So that the operations console knows whether the owner of a customer has come in. */
async function rememberFirstLogin(pool: Pool, userId: string): Promise<void> {
  await pool.query(
    "update users set first_login_at = now() where id = $1 and first_login_at is null",
    [userId],
  );
}

/**
 * Writes down that this login was made with a code. One that takes the place of another keeps what that one was. When the second step is
 * switched on, every other login of the person ends: it was made without.
 */
async function noteSecondStep(
  pool: Pool,
  { id, userId }: { id: string; userId: string },
  context: Context,
): Promise<void> {
  const { user, session } = context?.context.session ?? {};
  const isLoggedIn = user?.id === userId;
  if (context?.path?.startsWith("/two-factor/verify-") === true) {
    await pool.query("update sessions set second_step = true where id = $1", [
      id,
    ]);
    if (isLoggedIn)
      await pool.query("delete from sessions where user_id = $1 and id <> $2", [
        userId,
        id,
      ]);
    return;
  }
  if (isLoggedIn && session !== undefined)
    await pool.query(
      "update sessions set second_step = true where id = $1 and exists (select 1 from sessions where id = $2 and second_step)",
      [id, session.id],
    );
}

/** The library replaces the session of somebody who changes the password or the second factor. They go on where they were. */
function activeUntilNow(userId: string, context: Context): string | undefined {
  const { user, session } = context?.context.session ?? {};
  if (user?.id !== userId) return undefined;
  const { activeOrganizationId } = (session ?? {}) as {
    activeOrganizationId?: string | null;
  };
  return activeOrganizationId ?? undefined;
}

/** Whether the caller's own login goes on as a new one. `/sign-out` asks for no login first, so there it has really ended. */
function isRenewed(sessionId: string, context: Context): boolean {
  return context?.context.session?.session.id === sessionId;
}

/** Without a request it is our own code, which may always make an account. */
async function enter(
  door: SignUpDoor,
  { email }: { email: string },
  context: Context,
): Promise<void> {
  if (context?.request === undefined) return;
  await door.refuseClosed(email, context.request.headers);
}

/**
 * The ways into the account of a super admin: all of them ask for the password, and then for the second factor if it is on. The link of an
 * email and whatever Better Auth adds next don't.
 */
function provesPassword(path: string | undefined): boolean {
  return (
    path === "/sign-in/email" ||
    path === "/change-password" ||
    path?.startsWith("/two-factor/") === true
  );
}

/** Nobody gets a session who couldn't use it, or didn't prove enough. */
async function refuseLogin(
  pool: Pool,
  { role, emailVerified }: { role?: string | null; emailVerified?: boolean },
  path: string | undefined,
): Promise<void> {
  // Better Auth looks at it only when somebody logs in with a password.
  if (emailVerified !== true)
    throw refusal("EMAIL_NOT_VERIFIED", "Confirm your email address first");
  if (role === "super-admin") {
    if (provesPassword(path)) return;
    throw refusal(ErrorCode.PASSWORD_NEEDED, "Log in with your password");
  }
  if (await isOn(pool, "login")) return;
  throw new RefusedCallerError(
    ErrorCode.LOGIN_DISABLED,
    "Logging in is switched off at the moment.",
  );
}
