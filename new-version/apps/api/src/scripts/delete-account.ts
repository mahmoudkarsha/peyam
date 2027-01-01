import { randomUUIDv7 } from "node:crypto";
import { parseArgs } from "node:util";
import { Pool, type PoolClient } from "pg";
import { commandSettings } from "@/config/command.config.js";
import { PUBLISH_EVENT } from "@/shared/events/emitter-event-publisher.js";
import { createMessage } from "@/shared/messaging/message.js";

/** An organization of the person, and who is left in it without them. */
interface Membership {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly member_id: string;
  readonly role: string;
  readonly others: number;
  readonly other_owners: number;
}

/**
 * Deletes the account of a person who asks for it (SEC-PII-05): delete-account `<userId>`. It does the same as `POST /v1/me/delete`, for
 * somebody who can't log in any more: an organization that nobody else is in is switched off, and the others lose a member. Refuses the only
 * owner of an organization with other members, who would be left without one.
 */
async function main(): Promise<void> {
  const [userId] = parseArgs({ allowPositionals: true }).positionals;
  if (userId === undefined) throw new Error("usage: delete-account <userId>");
  const pool = new Pool({
    connectionString: commandSettings().get("DATABASE_URL", { infer: true }),
  });
  const client = await pool.connect();
  try {
    await client.query("begin");
    await leaveOrganizations(client, userId);
    await removeProfiles(client, userId);
    await remove(client, userId);
    await client.query("commit");
    process.stdout.write(
      `Deleted the account ${userId}\n${JSON.stringify({ msg: "person erased", userId, erasedAt: new Date().toISOString() })}\n`,
    );
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

async function leaveOrganizations(
  client: PoolClient,
  userId: string,
): Promise<void> {
  const memberships = await lockOrganizations(client, userId);
  const blocking = memberships.filter(
    ({ role, others, other_owners: owners }) =>
      role === "owner" && others > 0 && owners === 0,
  );
  if (blocking.length > 0) {
    const names = blocking.map(({ name }) => `"${name}"`).join(", ");
    throw new Error(
      `ACCOUNT_OWNS_ORGANIZATION: the only owner of ${names}. Make somebody else an owner, or delete the organization, first`,
    );
  }
  for (const membership of memberships) {
    // One after the other: they share one connection, which works for one organization at a time.
    // oxlint-disable-next-line no-await-in-loop
    await client.query("select set_config('app.organization_id', $1, true)", [
      membership.id,
    ]);
    // oxlint-disable-next-line no-await-in-loop
    await (membership.others === 0
      ? switchOff(client, membership)
      : leave(client, userId, membership));
  }
  await client.query("select set_config('app.organization_id', '', true)");
}

/** Also in organizations that were deleted and wait for their removal. A membership goes with the account, and a profile refers to none. */
async function removeProfiles(
  client: PoolClient,
  userId: string,
): Promise<void> {
  const { rows } = await client.query<{ id: string }>(
    "select organization_id as id from members where user_id = $1 order by organization_id",
    [userId],
  );
  for (const { id } of rows) {
    // One after the other: they share one connection, which works for one organization at a time.
    // oxlint-disable-next-line no-await-in-loop
    await client.query("select set_config('app.organization_id', $1, true)", [
      id,
    ]);
    // oxlint-disable-next-line no-await-in-loop
    await client.query(
      "delete from organizations.member_profiles where organization_id = $1 and user_id = $2",
      [id, userId],
    );
    // Also this person in the contacts of the others.
    // oxlint-disable-next-line no-await-in-loop
    await client.query(
      "delete from organizations.contacts where organization_id = $1 and (user_id = $2 or contact_user_id = $2)",
      [id, userId],
    );
  }
  await client.query("select set_config('app.organization_id', '', true)");
}

/** Or two owners could be deleted at the same moment, each seeing the other one. */
async function lockOrganizations(
  client: PoolClient,
  userId: string,
): Promise<Membership[]> {
  await client.query(
    `select 1 from organizations where id in (select organization_id from members where user_id = $1)
     order by id for no key update`,
    [userId],
  );
  const { rows } = await client.query<Membership>(
    `select o.id, o.name, o.slug, m.id as member_id, m.role, count(x.id)::int as others,
       (count(x.id) filter (where x.role = 'owner'))::int as other_owners
     from members m
     join organizations o on o.id = m.organization_id and o.deleted_at is null
     left join members x on x.organization_id = o.id and x.user_id <> m.user_id
     where m.user_id = $1
     group by o.id, m.id order by o.name, o.id`,
    [userId],
  );
  return rows;
}

/** As when its owner deletes it: its data is removed when the 30 days are over. */
async function switchOff(
  client: PoolClient,
  { id, name, slug }: Membership,
): Promise<void> {
  await client.query(
    "update organizations set deleted_at = now(), updated_at = now() where id = $1",
    [id],
  );
  await client.query(
    "update invitations set status = 'canceled', updated_at = now() where organization_id = $1 and status = 'pending'",
    [id],
  );
  await tell(client, id, "OrganizationSuspended", {
    organizationId: id,
    suspendedAt: new Date().toISOString(),
  });
  await note(client, id, {
    action: "organization.deleted",
    type: "organization",
    id,
    after: { name, slug },
  });
}

async function leave(
  client: PoolClient,
  userId: string,
  { id, member_id: memberId, role }: Membership,
): Promise<void> {
  await tell(client, id, "MemberLeft", {
    organizationId: id,
    userId,
    leftAt: new Date().toISOString(),
  });
  await note(client, id, {
    action: "member.left",
    type: "member",
    id: memberId,
    after: { userId, role },
  });
}

/** Saves an event for the app, as its own `publishReliably` does. */
async function tell(
  client: PoolClient,
  organizationId: string,
  event: string,
  values: object,
): Promise<void> {
  const { id, type, subject, data, time } = createMessage("api", {
    kind: "job",
    name: PUBLISH_EVENT,
    subject: event,
    data: { event, values },
  });
  await client.query(
    `insert into outbox (id, kind, type, subject, organization_id, payload, created_at, try_at)
     values ($1, 'job', $2, $3, $4, $5, $6, now())`,
    [id, type, subject, organizationId, JSON.stringify(data), time],
  );
}

async function note(
  client: PoolClient,
  organizationId: string,
  entry: { action: string; type: string; id: string; after: object },
): Promise<void> {
  await client.query(
    `insert into audit_log (id, organization_id, actor_type, actor_id, action, about_type, about_id, after)
     values ($1, $2, 'SYSTEM', 'delete-account', $3, $4, $5, $6)`,
    [
      randomUUIDv7(),
      organizationId,
      entry.action,
      entry.type,
      entry.id,
      JSON.stringify(entry.after),
    ],
  );
}

/** What the database doesn't remove with the account: it is kept by the address, or without a reference. */
async function remove(client: PoolClient, userId: string): Promise<void> {
  const { rows } = await client.query<{ email: string }>(
    "select email from users where id = $1",
    [userId],
  );
  const [user] = rows;
  if (user === undefined) throw new Error("there is no such account");
  await client.query(
    "delete from authentication.account_invitations where email = $1 or accepted_user_id = $2",
    [user.email, userId],
  );
  await client.query("delete from invitations where lower(email) = $1", [
    user.email,
  ]);
  await client.query("delete from verifications where value = $1", [userId]);
  // The devices that got notifications.
  await client.query("delete from chat.push_registrations where user_id = $1", [
    userId,
  ]);
  await client.query("delete from users where id = $1", [userId]);
  // A restored backup brings the person back: then this list says who has to go again (SEC-PII-05e).
  await client.query(
    `insert into authentication.erasures (id) values ($1)
     on conflict (id) do update set erased_at = now(), updated_at = now()`,
    [userId],
  );
  await client.query(
    `insert into audit_log (id, actor_type, actor_id, action, about_type, about_id)
     values ($1, 'SYSTEM', 'delete-account', 'account.deleted', 'user', $2)`,
    [randomUUIDv7(), userId],
  );
}

try {
  await main();
} catch (error) {
  const reason = error instanceof Error ? error.message : String(error);
  process.stderr.write(`delete-account: ${reason}\n`);
  process.exitCode = 1;
}
