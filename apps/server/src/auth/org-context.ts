import {
  type CanActivate,
  ConflictException,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
  applyDecorators,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { OrgSettingsService, type OrgState } from '../orgs/org-settings.service.js';
import { ORG_ADMIN_ROLES, hasOrgRole, orgRoles, type statements } from './access.js';
import { AuthDbService } from './auth-db.service.js';

/** Session shape attached by @thallesp/nestjs-better-auth's AuthGuard. */
export interface RequestSession {
  session: { id: string; token: string; userId: string; activeOrganizationId?: string | null };
  user: {
    id: string;
    name: string;
    email: string;
    image?: string | null;
    role?: string | null;
    banned?: boolean | null;
  };
}

/** Tenant context for a request. Never derived from request bodies. */
export interface OrgContext {
  userId: string;
  sessionId: string;
  orgId: string;
  memberId: string;
  role: string;
  user: RequestSession['user'];
  settings: OrgState;
  isOrgAdmin: boolean;
}

type Permission = { [K in keyof typeof statements]?: (typeof statements)[K][number][] };

const ORG_PERMISSION = 'messenger:org-permission';
const ORG_ADMIN = 'messenger:org-admin';
const ORG_OWNER = 'messenger:org-owner';

export function getRequestSession(req: Request): RequestSession {
  const s = (req as unknown as { session?: RequestSession }).session;
  if (!s?.user) throw new UnauthorizedException();
  return s;
}

/** Checks an org role (possibly comma-separated) against the access-control definition. */
export function roleHasPermission(role: string, permission: Permission): boolean {
  return role
    .split(',')
    .map((r) => r.trim() as keyof typeof orgRoles)
    .some((r) => orgRoles[r]?.authorize(permission as never).success);
}

@Injectable()
export class OrgGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authDb: AuthDbService,
    private readonly orgSettings: OrgSettingsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const { session, user } = getRequestSession(req);

    const orgId = session.activeOrganizationId;
    if (!orgId) throw new ConflictException({ message: 'No active organization', code: 'NO_ACTIVE_ORG' });

    const member = await this.authDb.findMember(orgId, user.id);
    if (!member) throw new ForbiddenException({ message: 'Not a member of this organization', code: 'NOT_MEMBER' });

    const settings = await this.orgSettings.get(orgId);
    if (settings.suspended) {
      throw new ForbiddenException({ message: 'Organization suspended', code: 'ORG_SUSPENDED' });
    }

    const ctx: OrgContext = {
      userId: user.id,
      sessionId: session.id,
      orgId,
      memberId: member.id,
      role: member.role,
      user,
      settings,
      isOrgAdmin: hasOrgRole(member.role, ORG_ADMIN_ROLES),
    };

    if (this.reflector.get<boolean>(ORG_ADMIN, context.getHandler()) ||
        this.reflector.get<boolean>(ORG_ADMIN, context.getClass())) {
      if (!ctx.isOrgAdmin) throw new ForbiddenException('Organization admin only');
    }
    if (this.reflector.get<boolean>(ORG_OWNER, context.getHandler()) ||
        this.reflector.get<boolean>(ORG_OWNER, context.getClass())) {
      if (!hasOrgRole(member.role, ['owner'])) {
        throw new ForbiddenException({ message: 'Organization owner only', code: 'OWNER_ONLY' });
      }
    }
    const permission = this.reflector.get<Permission>(ORG_PERMISSION, context.getHandler());
    if (permission && !roleHasPermission(member.role, permission)) {
      throw new ForbiddenException('Missing organization permission');
    }

    (req as unknown as { org: OrgContext }).org = ctx;
    return true;
  }
}

@Injectable()
export class PlatformAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = getRequestSession(context.switchToHttp().getRequest<Request>());
    if (!user.role?.split(',').includes('admin')) throw new ForbiddenException('Platform admin only');
    return true;
  }
}

/** Requires an active org membership; exposes it via @Org(). */
export const UseOrg = () => UseGuards(OrgGuard);
export const OrgAdminOnly = () => applyDecorators(SetMetadata(ORG_ADMIN, true), UseGuards(OrgGuard));
/** Requires the active org role `owner` (checked against Better Auth's member row). */
export const OrgOwnerOnly = () => applyDecorators(SetMetadata(ORG_OWNER, true), UseGuards(OrgGuard));
export const OrgPermission = (permission: Permission) =>
  applyDecorators(SetMetadata(ORG_PERMISSION, permission), UseGuards(OrgGuard));
export const PlatformAdmin = () => UseGuards(PlatformAdminGuard);

export const Org = createParamDecorator((_: unknown, ctx: ExecutionContext): OrgContext => {
  const req = ctx.switchToHttp().getRequest<{ org?: OrgContext }>();
  if (!req.org) throw new Error('@Org() used without @UseOrg()');
  return req.org;
});

export const CurrentSession = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): RequestSession => getRequestSession(ctx.switchToHttp().getRequest()),
);
