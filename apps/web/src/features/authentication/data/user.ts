import { permissionsOfMember } from "@newstarters/talk-authorization";
import type { Me } from "@/shared/http";
import type { Membership, Role, User } from "../domain/user";

/** The user as the app knows them, from the answer of `GET /v1/me`. */
export function toUser({
  user,
  organizations,
  activeOrganizationId,
  twoFactorEnabled,
  createsGroups,
}: Me): User {
  const memberships: Membership[] = organizations.map(({ id, name, role }) => ({
    id,
    name,
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the contract's roles, in the case of our rules
    role: role.toLowerCase() as Role,
  }));
  const active = memberships.find(({ id }) => id === activeOrganizationId);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    language: user.locale,
    hasSecondFactor: twoFactorEnabled,
    organizations: memberships,
    activeOrganization: active,
    createsGroups: createsGroups === true,
    permissions: new Set(active ? permissionsOfMember(active.role) : []),
  };
}
