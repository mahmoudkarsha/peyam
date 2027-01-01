import type { Permission } from "@peyam/authorization";
import {
  applyDecorators,
  type CanActivate,
  type ExecutionContext,
  Injectable,
  SetMetadata,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AuthenticatedRequest } from "@/shared/authentication/current-caller.js";
import {
  ALLOWED_WITHOUT_SECOND_STEP,
  PUBLIC,
} from "@/shared/authentication/marks.js";
import { secondStepRequired } from "@/shared/authentication/second-step.js";
import {
  ForbiddenError,
  NoOrganizationError,
} from "@/shared/errors/shared-errors.js";
import { isForMembers } from "./member-permissions.js";

const NEEDS = "authorization:needs";
const AS_SUPER_ADMIN = "authorization:as-super-admin";
const ANY_USER = "any user";

/** The permission an endpoint needs. */
export const Needs = (permission: Permission) => SetMetadata(NEEDS, permission);

/**
 * The same for the operations console, when members have a permission with that name too: what an owner may do with their own customer
 * never counts for all of them.
 */
export const NeedsAsSuperAdmin = (permission: Permission) =>
  applyDecorators(Needs(permission), SetMetadata(AS_SUPER_ADMIN, true));

/** Opens an endpoint to everybody who is logged in. */
export const AnyUser = () => SetMetadata(NEEDS, ANY_USER);

/** What an endpoint needs. */
export interface Needed {
  /** Without it, a login is enough. */
  readonly permission?: Permission;
  /** Only a super admin has it: no member, whatever they may do in their organization. */
  readonly ofSuperAdmin: boolean;
}

/** Undefined when the endpoint doesn't say. */
export function neededIn(
  reflector: Reflector,
  context: ExecutionContext,
): Needed | undefined {
  const places = [context.getHandler(), context.getClass()];
  const needed = reflector.getAllAndOverride<
    Permission | typeof ANY_USER | undefined
  >(NEEDS, places);
  if (needed === undefined) return undefined;
  if (needed === ANY_USER) return { ofSuperAdmin: false };
  const isMarked =
    reflector.getAllAndOverride<true | undefined>(AS_SUPER_ADMIN, places) ??
    false;
  return {
    permission: needed,
    ofSuperAdmin: isMarked || !isForMembers(needed),
  };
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
    if (
      user.lacksSecondStep === true &&
      this.reflector.getAllAndOverride<true | undefined>(
        ALLOWED_WITHOUT_SECOND_STEP,
        places,
      ) !== true
    )
      throw secondStepRequired();
    const { permission, ofSuperAdmin } = needed;
    const { ownPermissions = [], permissions } = user;
    const given = ofSuperAdmin ? ownPermissions : permissions;
    if (permission === undefined || given.includes(permission)) return true;
    // Not "you may not": with an organization, the same person perhaps may.
    if (user.organizationId === undefined && !ofSuperAdmin)
      throw new NoOrganizationError();
    throw new ForbiddenError();
  }
}
