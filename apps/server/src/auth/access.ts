import { createAccessControl } from 'better-auth/plugins/access';
import {
  adminAc,
  defaultStatements,
  memberAc,
  ownerAc,
} from 'better-auth/plugins/organization/access';

/**
 * Org-level permissions. Better Auth's defaults cover organization/member/invitation;
 * we add Messenger-specific statements.
 *
 * - conversation:create  → create groups/channels (members get it per-member via
 *                          MemberProfile.canCreateGroups, see OrgContext.canCreateGroups)
 * - orgSettings:update   → change org policies such as single-device (owners only)
 * - orgStats:view        → see member status / stats in the admin console
 */
export const statements = {
  ...defaultStatements,
  conversation: ['create'],
  orgSettings: ['update'],
  orgStats: ['view'],
} as const;

export const ac = createAccessControl(statements);

export const memberRole = ac.newRole({
  ...memberAc.statements,
});

export const adminRole = ac.newRole({
  ...adminAc.statements,
  conversation: ['create'],
  orgStats: ['view'],
});

export const ownerRole = ac.newRole({
  ...ownerAc.statements,
  conversation: ['create'],
  orgSettings: ['update'],
  orgStats: ['view'],
});

export const orgRoles = { owner: ownerRole, admin: adminRole, member: memberRole };

/** Role names that administer an org (admin console access). */
export const ORG_ADMIN_ROLES = ['owner', 'admin'];

export function hasOrgRole(memberRole: string, roles: string[]): boolean {
  return memberRole
    .split(',')
    .map((r) => r.trim())
    .some((r) => roles.includes(r));
}
