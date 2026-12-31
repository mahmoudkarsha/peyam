import { Inject, Injectable } from "@nestjs/common";
import { permissionsOfPerson } from "@peyam/authorization";
import type { Pool } from "pg";
import { UnauthenticatedError } from "@/shared/errors/shared-errors.js";
import { AUTH_POOL } from "./auth.js";
import type { PersonCaller } from "./caller.js";
import { LoginLibrary } from "./login-library.js";
import { permissionsIn } from "./organization-roles.js";
import { refusePerson } from "./refusal.js";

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
    const login = await auth.api.getSession({ headers });
    if (login === null) throw new UnauthenticatedError();
    const { user, session } = login;
    const chosen = session.activeOrganizationId ?? undefined;
    const { adapter } = await auth.$context;
    const ofMember =
      chosen === undefined
        ? undefined
        : await permissionsIn(adapter, chosen, user.id);
    // The session keeps the organization of somebody who was removed. It must never go further than this (AUTHZ-CUST-03).
    const organizationId = ofMember === undefined ? undefined : chosen;
    await refusePerson(this.pool, user, organizationId);
    return {
      id: user.id,
      emailVerified: user.emailVerified,
      sessionId: session.id,
      ...(organizationId === undefined ? {} : { organizationId }),
      permissions: [...permissionsOfPerson(user.role), ...(ofMember ?? [])],
    };
  }
}
