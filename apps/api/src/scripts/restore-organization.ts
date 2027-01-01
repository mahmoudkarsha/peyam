import { randomUUIDv7 } from "node:crypto";
import { parseArgs } from "node:util";
import { isUUID } from "class-validator";
import { Pool, type PoolClient } from "pg";
import { commandSettings } from "@/config/command.config.js";

/**
 * Undoes the deletion of an organization whose data wasn't removed yet (TENANT-07b): restore-organization `<organizationId>`. A
 * suspension stays. The API sees it within seconds, when it reads the standing of the organization again.
 */
async function main(): Promise<void> {
  const [id] = parseArgs({ allowPositionals: true }).positionals;
  if (!isUUID(id))
    throw new Error("usage: restore-organization <organizationId>");
  const organizationId = (id as string).toLowerCase();
  const pool = new Pool({
    connectionString: commandSettings().get("DATABASE_URL", { infer: true }),
  });
  const client = await pool.connect();
  try {
    await client.query("begin");
    const name = await restore(client, organizationId);
    await client.query("commit");
    process.stdout.write(`Restored "${name}" (${organizationId})\n`);
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

async function restore(client: PoolClient, id: string): Promise<string> {
  // The removal locks the row too. So either this comes first, or it finds nothing any more.
  const { rows } = await client.query<{
    name: string;
    deleted_at: Date | null;
    of_deleted: boolean;
  }>(
    `select o.name, o.deleted_at, c.deleted_at is not null as of_deleted
     from organizations o join customers c on c.id = o.customer_id where o.id = $1 for update of o`,
    [id],
  );
  const [organization] = rows;
  if (organization === undefined)
    throw new Error("there is no such organization. Its data may be removed");
  if (organization.deleted_at === null)
    throw new Error("this organization isn't deleted");
  if (organization.of_deleted)
    throw new Error(
      "its customer is deleted. Bring that back in the operations console",
    );
  const owners = await client.query(
    "select 1 from members where organization_id = $1 and role = 'owner' limit 1",
    [id],
  );
  if (owners.rows.length === 0)
    throw new Error("it has no owner any more: their account was deleted");
  await client.query(
    "update organizations set deleted_at = null, updated_at = now() where id = $1",
    [id],
  );
  await client.query("select set_config('app.organization_id', $1, true)", [
    id,
  ]);
  await client.query(
    `insert into audit_log (id, organization_id, actor_type, actor_id, action, about_type, about_id, before)
     values ($1, $2::uuid, 'SYSTEM', 'restore-organization', 'organization.restored', 'organization', $2::uuid::text, $3)`,
    [
      randomUUIDv7(),
      id,
      JSON.stringify({ deletedAt: organization.deleted_at.toISOString() }),
    ],
  );
  return organization.name;
}

try {
  await main();
} catch (error) {
  const reason = error instanceof Error ? error.message : String(error);
  process.stderr.write(`restore-organization: ${reason}\n`);
  process.exitCode = 1;
}
