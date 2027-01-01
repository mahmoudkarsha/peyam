import { randomUUIDv7 } from "node:crypto";
import { parseArgs } from "node:util";
import { Pool } from "pg";
import { commandSettings } from "@/config/command.config.js";
import { type Auth, createAuth } from "@/shared/authentication/auth.js";
import { authSettingsIn } from "@/shared/authentication/auth-settings.js";
import { LoginFeatures } from "@/shared/authentication/login-features.js";
import { oneTimeLink } from "@/shared/authentication/one-time-link.js";

/** Creates a super admin and prints a link to set the password: create-super-admin `--email <address> [--additional]` */
async function main(): Promise<void> {
  const { email, additional } = parseArgs({
    options: { email: { type: "string" }, additional: { type: "boolean" } },
  }).values;
  if (email?.includes("@") !== true) throw new Error("--email is required");
  const settings = commandSettings();
  const pool = new Pool({
    connectionString: settings.get("DATABASE_URL", { infer: true }),
  });
  try {
    if (additional !== true) await refuseSecond(pool);
    const nobody = () => {};
    const mail = { confirmAddress: nobody, resetPassword: nobody };
    const features = new LoginFeatures();
    const auth = createAuth({
      ...authSettingsIn(settings),
      pool,
      libraryPool: pool, // one account at a time, so nobody waits for anybody
      mail,
      features,
    });
    const id = await createSuperAdmin(auth, pool, email);
    const console = settings.get("OPERATIONS_CONSOLE_ORIGIN", { infer: true });
    const link = await oneTimeLink(auth, id, `${console}/set-password`, 1);
    process.stdout.write(`Open this within an hour:\n${link}\n`);
  } finally {
    await pool.end();
  }
}

async function refuseSecond(pool: Pool): Promise<void> {
  const { rowCount } = await pool.query(
    "select 1 from users where role = 'super-admin'",
  );
  if (rowCount !== 0)
    throw new Error(
      "there is a super admin already. For one more, add --additional",
    );
}

async function createSuperAdmin(
  auth: Auth,
  pool: Pool,
  email: string,
): Promise<string> {
  const { user } = await auth.api.createUser({
    body: {
      email,
      name: email,
      role: "super-admin",
      data: { emailVerified: true },
    },
  });
  await pool.query(
    `insert into audit_log (id, actor_type, actor_id, action, about_type, about_id)
     values ($1, 'SYSTEM', 'create-super-admin', 'super-admin.created', 'user', $2)`,
    [randomUUIDv7(), user.id],
  );
  return user.id;
}

try {
  await main();
} catch (error) {
  const reason = error instanceof Error ? error.message : String(error);
  process.stderr.write(`create-super-admin: ${reason}\n`);
  process.exitCode = 1;
}
