import { randomUUIDv7 } from "node:crypto";
import { parseArgs } from "node:util";
import { Pool, type PoolClient } from "pg";
import { commandSettings } from "@/config/command.config.js";
import { saveEvent } from "./shared/save-event.js";

/** A super admin, and whether they could log in now: not banned, and with a password. */
interface SuperAdmin {
  readonly id: string;
  readonly email: string;
  readonly can_log_in: boolean;
}

/**
 * Takes the role of a super admin away: remove-super-admin `--email <address>`. The account is blocked too. It was made for the platform,
 * and as an ordinary one it could be invited into an organization, with a password and a history that nobody there knows. Refuses the last
 * one who can log in, or nobody could reach the operations console.
 */
async function main(): Promise<void> {
  const { email } = parseArgs({
    options: { email: { type: "string" } },
  }).values;
  if (email?.includes("@") !== true) throw new Error("--email is required");
  const pool = new Pool({
    connectionString: commandSettings().get("DATABASE_URL", { infer: true }),
  });
  const client = await pool.connect();
  try {
    await client.query("begin");
    const { id } = await choose(client, email.toLowerCase());
    await remove(client, id);
    await client.query("commit");
    // A login that ran at the same moment can have made a session after the first look.
    await endSessions(client, id);
    process.stdout.write(
      `${email} is no super admin any more. The account is blocked and logged out everywhere\n`,
    );
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

/**
 * Holds all super admins until the transaction ends, in the order of the console's bans: a second command, or a ban, waits, and then sees
 * who is left.
 */
async function choose(client: PoolClient, email: string): Promise<SuperAdmin> {
  await client.query(
    "select id from users where role = 'super-admin' order by id for no key update",
  );
  const { rows } = await client.query<SuperAdmin>(
    `select u.id, u.email,
       not (coalesce(u.banned, false) and coalesce(u.ban_expires_at > now(), true))
         and exists (select 1 from accounts a where a.user_id = u.id and a.password is not null) as can_log_in
     from users u where u.role = 'super-admin'`,
  );
  const chosen = rows.find((one) => one.email === email);
  if (chosen === undefined)
    throw new Error("there is no super admin with this address");
  const isLast = rows.every((one) => one === chosen || !one.can_log_in);
  if (chosen.can_log_in && isLast)
    throw new Error(
      "this is the last super admin who can log in. Make another one first, with create-super-admin --additional, and let them choose a password",
    );
  return chosen;
}

async function remove(client: PoolClient, id: string): Promise<void> {
  await client.query(
    `update users set role = 'user', banned = true, ban_reason = 'No super admin any more', ban_expires_at = null, updated_at = now()
     where id = $1`,
    [id],
  );
  await endSessions(client, id);
  // A link that still sets a password.
  await client.query("delete from verifications where value = $1", [id]);
  // Ends open connections, calls and notifications, as a ban in the console does.
  await saveEvent(client, undefined, "AccountBlocked", {
    userId: id,
    blockedAt: new Date().toISOString(),
  });
  await client.query(
    `insert into audit_log (id, actor_type, actor_id, action, about_type, about_id)
     values ($1, 'SYSTEM', 'remove-super-admin', 'super-admin.removed', 'user', $2)`,
    [randomUUIDv7(), id],
  );
}

async function endSessions(client: PoolClient, id: string): Promise<void> {
  await client.query("delete from sessions where user_id = $1", [id]);
}

try {
  await main();
} catch (error) {
  const reason = error instanceof Error ? error.message : String(error);
  process.stderr.write(`remove-super-admin: ${reason}\n`);
  process.exitCode = 1;
}
