// What the old driver needs to know about the running old version. Read from the `.env` in the root of the repo,
// which `old-stack/start.sh` uses too. Never a real one (working rules, 5).
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const file = fileURLToPath(new URL("../../../../../.env", import.meta.url));
const read = existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};

/** One setting of the old version. */
export function setting(name: string, fallback = ""): string {
  return process.env[name] ?? read[name] ?? fallback;
}

/** The copies of the old API: people are spread over them. */
export const APIS = setting(
  "E2E_OLD_APIS",
  `http://localhost:${setting("PORT", "3310")},http://localhost:3311`,
).split(",");

/** The origin of the old web app: the old version trusts it. */
export const ORIGIN = setting("APP_URL", "http://localhost:5310");

/** The mail catcher. */
export const MAILPIT = setting("E2E_OLD_MAIL_URL", "http://localhost:8325");

/** The account of the operator that the start script made. */
export const OPERATOR = {
  email: setting("PLATFORM_ADMIN_EMAIL", "admin@example.com"),
  password: setting("E2E_OLD_OPERATOR_PASSWORD"),
};
