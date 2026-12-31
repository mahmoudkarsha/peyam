import type { Permission } from "@peyam/authorization";
import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  SetMetadata,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AuthenticatedRequest } from "@/shared/authentication/current-caller.js";
import { PUBLIC } from "@/shared/authentication/marks.js";
import {
  ForbiddenError,
  NoOrganizationError,
} from "@/shared/errors/shared-errors.js";
import { isForMembers } from "./member-permissions.js";

const NEEDS = "authorization:needs";
const ANY_USER = "any user";

/** The permission an endpoint needs. */
export const Needs = (permission: Permission) => SetMetadata(NEEDS, permission);

/** Opens an endpoint to everybody who is logged in. */
export const AnyUser = () => SetMetadata(NEEDS, ANY_USER);

/** What an endpoint needs. Without a permission, a login is enough. Undefined when the endpoint doesn't say. */
export function neededIn(
  reflector: Reflector,
  context: ExecutionContext,
): { permission?: Permission } | undefined {
  const places = [context.getHandler(), context.getClass()];
  const needed = reflector.getAllAndOverride<
    Permission | typeof ANY_USER | undefined
  >(NEEDS, places);
  if (needed === undefined) return undefined;
  return needed === ANY_USER ? {} : { permission: needed };
}

/** Refuses a caller without the endpoint's permission, and every endpoint that doesn't say what it needs (AUTHZ-03). */
@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const places = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, places)) return true;
    const needed = neededIn(this.reflector, context);
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (needed === undefined || user === undefined) throw new ForbiddenError();
    const { permission } = needed;
    if (permission === undefined || user.permissions.includes(permission))
      return true;
    // Not "you may not": with an organization, the same person perhaps may.
    if (user.organizationId === undefined && isForMembers(permission))
      throw new NoOrganizationError();
    throw new ForbiddenError();
  }
}
