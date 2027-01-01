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
import { ReadOnlyCheck } from "./read-only.js";

/**
 * Refuses everybody whose organization is suspended, except on endpoints with `@AllowWhenSuspended()` and those of super admins. Refuses
 * every change when its plan has ended, except what {@link ReadOnlyCheck} names.
 */
@Injectable()
export class OrganizationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly standings: OrganizationStandings,
    private readonly plans: ReadOnlyCheck,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const { user } = request;
    // Public, or somebody without an organization: the guards before this one let them in.
    if (user?.organizationId === undefined) return true;
    // A super admin who is a member of this organization can still lift the suspension, and record a payment.
    if (neededIn(this.reflector, context)?.ofSuperAdmin === true) return true;
    const { organizationId } = user;
    const { isSuspended } = await this.standings.find(organizationId);
    if (isSuspended && !this.isAllowedAnyway(context)) throw suspended();
    const { path } = request.route as { readonly path: string };
    await this.plans.refuseRequest(organizationId, request.method, path);
    return true;
  }

  private isAllowedAnyway(context: ExecutionContext): boolean {
    const places = [context.getHandler(), context.getClass()];
    return (
      this.reflector.getAllAndOverride<true | undefined>(
        ALLOWED_WHEN_SUSPENDED,
        places,
      ) ?? false
    );
  }
}
