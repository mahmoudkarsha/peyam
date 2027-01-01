import { isUUID } from "class-validator";
import type { Pool } from "pg";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import { deletedAmong } from "./deleted-organizations.js";
import type { LoginPathRequest } from "./login-paths.js";
import { checkOf } from "./open-paths.js";
import type { Login } from "./organization-roles.js";
import { RefusedCallerError, refusePerson } from "./refusal.js";

/** Who asks. */
export type PathCaller = Pick<
  LoginPathRequest,
  "userId" | "sessionId" | "hasTemporaryPassword"
>;

/** What our guard is for our own endpoints, for those that Better Auth answers: it knows no switches and no deleted organizations. */
export class PathGuard {
  constructor(
    private readonly pool: Pool,
    private readonly findLogin: (headers: Headers) => Promise<Login | null>,
  ) {}

  /**
   * Who calls. Empty for somebody without a login: the library refuses them itself.
   *
   * @throws RefusedCallerError when they can't go on right now.
   */
  async letIn(request: LoginPathRequest): Promise<PathCaller> {
    const check = checkOf(request.path);
    if (check === "nobody") return {};
    const login = await this.findLogin(request.headers);
    if (login === null) return {};
    const { user, session } = login;
    const hasTemporaryPassword = user.mustChangePassword ?? false;
    if (request.path === "/organization/set-active")
      await this.refuseDeleted(request);
    await refusePerson(
      this.pool,
      {
        ...user,
        mustChangePassword: check === "password" ? false : hasTemporaryPassword,
      },
      undefined,
    );
    return { userId: user.id, sessionId: session.id, hasTemporaryPassword };
  }

  /** Without those that were deleted: the library knows only whose rows are there. */
  async withoutDeleted(organizations: readonly unknown[]): Promise<unknown[]> {
    const idOf = (one: unknown) => (one as { readonly id: string }).id;
    const deleted = await deletedAmong(this.pool, organizations.map(idOf));
    return organizations.filter((one) => !deleted.has(idOf(one)));
  }

  /** Nobody goes back into one that was deleted, by its ID or by its slug. */
  private async refuseDeleted({ body }: LoginPathRequest): Promise<void> {
    const id = idIn(body, "organizationId");
    const { organizationSlug: slug } = body;
    const named = [
      ...(id === undefined ? [] : [id]),
      ...(typeof slug === "string" ? await this.idsOfSlug(slug) : []),
    ];
    const deleted = await deletedAmong(this.pool, named);
    if (deleted.size > 0) throw notFound();
  }

  private async idsOfSlug(slug: string): Promise<string[]> {
    const { rows } = await this.pool.query<{ id: string }>(
      "select id from organizations where slug = $1",
      [slug],
    );
    return rows.map(({ id }) => id);
  }
}

function notFound(): RefusedCallerError {
  return new RefusedCallerError(
    ErrorCode.ORGANIZATION_NOT_FOUND,
    "There is no such organization.",
  );
}

function idIn(
  values: Readonly<Record<string, unknown>>,
  field: string,
): string | undefined {
  const value = values[field];
  if (value === undefined || value === null || value === "") return undefined;
  // PostgreSQL reads capitals too, but whoever keeps something by the ID, such as a cache, would look for another text.
  if (isUUID(value)) return (value as string).toLowerCase();
  throw new ValidationFailedError([{ field, code: "WRONG_FORMAT" }]);
}
