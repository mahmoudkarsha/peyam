import {
  type MemberPermission,
  permissionsOfMember,
} from "@newstarters/talk-authorization";
import type { DBAdapter } from "better-auth";

type Adapter = Pick<DBAdapter, "findOne">;

/** What Better Auth says about who is calling. */
export interface Login {
  readonly user: {
    readonly id: string;
    readonly role?: string | null;
    readonly mustChangePassword?: boolean | null;
  };
  readonly session: {
    readonly id: string;
    readonly activeOrganizationId?: string | null;
  };
}

/** What a user may do in an organization. Undefined when they are not a member, or not any more. */
export async function permissionsIn(
  adapter: Adapter,
  organizationId: string,
  userId: string,
): Promise<readonly MemberPermission[] | undefined> {
  const member = await adapter.findOne<{ role: string }>({
    model: "member",
    where: [
      { field: "organizationId", value: organizationId },
      { field: "userId", value: userId },
    ],
  });
  return member === null ? undefined : permissionsOfMember(member.role);
}
