import { appendFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { auth } from "../shared/authentication/auth.js";
import { oneTimeLink } from "../shared/authentication/one-time-link.js";

const ROLE = "admin";
/** The web app's address. The variable has the name of the app's folder: `apps/web`. */
// oxlint-disable-next-line node/no-process-env -- a command runs outside Nest, without its ConfigService
const webOrigin = process.env["WEB_ORIGIN"];
const { internalAdapter } = await auth.$context;

/** The roles of a user, which Better Auth keeps as "user,accountant". */
function rolesOf(user: object): readonly string[] {
  const text = "role" in user && typeof user.role === "string" ? user.role : "";
  return text.split(",").filter((name) => name !== "");
}

async function hasAdministrator(): Promise<boolean> {
  const where = [{ field: "role", operator: "contains" as const, value: ROLE }];
  const users = await internalAdapter.listUsers(100, 0, undefined, where);
  return users.some((user) => rolesOf(user).includes(ROLE));
}

/** Writes to the log of the container, which has no line of a command that is started inside it (AUTHZ-07). */
function log(userId: string): void {
  const timestamp = new Date().toISOString();
  const message = "role given with create-admin";
  const line = `${JSON.stringify({ level: "WARN", timestamp, message, userId, role: ROLE })}\n`;
  try {
    appendFileSync("/proc/1/fd/1", line);
  } catch {
    process.stderr.write(line); // not in a container
  }
}

/** Makes an account for a new address, and prints a link to choose a password. */
async function addAccount(email: string): Promise<void> {
  if (webOrigin === undefined) throw new Error("WEB_ORIGIN isn't set");
  const { user } = await auth.api.createUser({
    body: { email, name: email, role: ROLE, data: { emailVerified: true } },
  });
  log(user.id);
  const link = await oneTimeLink(user.id, webOrigin, 1);
  process.stdout.write(`Open this within an hour:\n${link}\n`);
}

/** Gives somebody the role admin: `create-admin --email <address> [--additional]`. */
async function main(): Promise<void> {
  const { email, additional = false } = parseArgs({
    options: { email: { type: "string" }, additional: { type: "boolean" } },
  }).values;
  if (!email?.includes("@")) throw new Error("--email is required");
  if (!additional && (await hasAdministrator()))
    throw new Error(
      "there is an administrator already. For one more, add --additional",
    );
  const found = await internalAdapter.findUserByEmail(email);
  if (found === null) return addAccount(email);
  const { user } = found;
  // Whoever signed up with somebody else's address knows the password of that account.
  if (!user.emailVerified)
    throw new Error("nobody confirmed the address of this account yet");
  const role = [...new Set([...rolesOf(user), ROLE])].join(",");
  await internalAdapter.updateUser(user.id, { role });
  log(user.id);
  process.stdout.write("This account is an administrator now.\n");
}

try {
  await main();
  process.exit(0);
} catch (error) {
  const reason = error instanceof Error ? error.message : String(error);
  process.stderr.write(`create-admin: ${reason}\n`);
  process.exit(1);
}
