import { Inject, Injectable } from "@nestjs/common";
import { permissionsOfPerson } from "@newstarters/talk-authorization";
import type { Pool } from "pg";
import { UnauthenticatedError } from "@/shared/errors/shared-errors.js";
import { AUTH_POOL } from "./auth.js";
import type { PersonCaller } from "./caller.js";
import { LoginLibrary } from "./login-library.js";
import { permissionsIn } from "./organization-roles.js";
import { refusePerson } from "./refusal.js";
import { lacksSecondStep } from "./second-step.js";

/** Finds out who sent a request, and refuses who can't go on right now (AUTHN-03, OPS-SWITCH-01). */
@Injectable()
export class CallerFinder {
  constructor(
    private readonly library: LoginLibrary,
    @Inject(AUTH_POOL) private readonly pool: Pool,
  ) {}

  /** @throws UnauthenticatedError without a login that counts. */
  async find(headers: Headers): Promise<PersonCaller> {
    const { auth } = this.library;
    const found = await auth.api.getSession({ headers });
    if (found === null) throw new UnauthenticatedError();
    const { user, session } = found;
    const chosen = session.activeOrganizationId ?? undefined;
    const { adapter } = await auth.$context;
    const ofMember =
      chosen === undefined
        ? undefined
        : await permissionsIn(adapter, chosen, user.id);
    // The session keeps the organization of somebody who was removed. It must never go further than this (AUTHZ-CUST-03).
    const organizationId = ofMember === undefined ? undefined : chosen;
    await refusePerson(this.pool, user, organizationId);
    const login = { userId: user.id, sessionId: session.id, organizationId };
    const ownPermissions = permissionsOfPerson(user.role);
    return {
      id: user.id,
      emailVerified: user.emailVerified,
      sessionId: session.id,
      ...(organizationId === undefined ? {} : { organizationId }),
      permissions: [...ownPermissions, ...(ofMember ?? [])],
      ownPermissions,
      ...((await lacksSecondStep(this.pool, login)) && {
        lacksSecondStep: true as const,
      }),
    };
  }
}
