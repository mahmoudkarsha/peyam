import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AuthenticatedRequest } from "@/shared/authentication/current-caller.js";
import { ALLOWED_WHEN_SUSPENDED } from "@/shared/authentication/marks.js";
import {
  OrganizationStandings,
  suspended,
} from "@/shared/authentication/organization-standings.js";
import { neededIn } from "./authorization.guard.js";
import { isForMembers } from "./member-permissions.js";

/**
 * Refuses everybody whose organization is suspended, except on endpoints with `@AllowWhenSuspended()` and those of super admins.
 */
@Injectable()
export class OrganizationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly standings: OrganizationStandings,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    // Public, or somebody without an organization: the guards before this one let them in.
    if (user?.organizationId === undefined) return true;
    const { organizationId } = user;
    const { isSuspended } = await this.standings.find(organizationId);
    if (isSuspended && !this.isAllowedAnyway(context)) throw suspended();
    return true;
  }

  private isAllowedAnyway(context: ExecutionContext): boolean {
    const places = [context.getHandler(), context.getClass()];
    const needed = neededIn(this.reflector, context);
    // A super admin who is a member of this organization can still lift the suspension.
    if (needed?.permission !== undefined && !isForMembers(needed.permission))
      return true;
    return (
      this.reflector.getAllAndOverride<true | undefined>(
        ALLOWED_WHEN_SUSPENDED,
        places,
      ) ?? false
    );
  }
}
