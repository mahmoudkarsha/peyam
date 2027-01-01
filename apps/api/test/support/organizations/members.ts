import { asOwner } from "../databases.js";
import { ask } from "../operations/console.js";

/** What an answer says that a test looks at. */
export interface Answer {
  readonly status: number;
  readonly body: unknown;
}

/** The status and the code of a problem, or only the status when there is none. */
export function outcomeOf({ status, body }: Answer): string {
  const code = (body as { code?: string } | null)?.code;
  return code === undefined ? String(status) : `${String(status)} ${code}`;
}

/** The profile of somebody in an organization, as if they had joined the way that people do. */
export async function withHandle(
  organizationId: string,
  userId: string,
  handle: string,
): Promise<void> {
  await asOwner(
    organizationId,
    `insert into organizations.member_profiles (id, organization_id, user_id, handle, handle_key)
     values (gen_random_uuid(), $1, $2, $3, $4)`,
    [organizationId, userId, handle, handle.toLowerCase()],
  );
}

/** What is kept of somebody in an organization. Undefined when nothing is. */
export async function profileOf(organizationId: string, userId: string) {
  const [row] = await asOwner<{
    handle: string;
    creates_groups: boolean;
    bio: string | null;
  }>(
    organizationId,
    "select handle, creates_groups, bio from organizations.member_profiles where organization_id = $1 and user_id = $2",
    [organizationId, userId],
  );
  return row;
}

/** Another organization of the same customer, with this person as its owner. */
export async function sisterOrganization(
  organizationId: string,
  ownerId: string,
): Promise<string> {
  const [row] = await ask<{ id: string }>(
    `insert into organizations (id, customer_id, name, slug)
     select gen_random_uuid(), customer_id, 'Sister', 's-' || gen_random_uuid() from organizations where id = $1 returning id`,
    [organizationId],
  );
  const id = row?.id ?? "";
  await ask(
    "insert into members (id, organization_id, user_id, role) values (gen_random_uuid(), $1, $2, 'owner')",
    [id, ownerId],
  );
  return id;
}
