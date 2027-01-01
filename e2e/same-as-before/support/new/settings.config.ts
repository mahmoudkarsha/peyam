// What the new driver needs to know about the running new version. Read from `new-stack/.env`, which
// `new-stack/start.sh` made for this stack only. Never a real one (working rules, 5).
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const file = fileURLToPath(new URL("../../new-stack/.env", import.meta.url));
const read = existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};

/** One setting of the new version. */
export function setting(name: string, fallback = ""): string {
  return process.env[name] ?? read[name] ?? fallback;
}

/** The copies of the new API: people are spread over them. */
export const APIS = setting(
  "E2E_NEW_APIS",
  "http://localhost:3410,http://localhost:3411",
).split(",");

/** The origin of the web app. */
export const ORIGIN = setting("WEB_ORIGIN");

/** The origin of the operations console. */
export const CONSOLE_ORIGIN = setting("OPERATIONS_CONSOLE_ORIGIN");

/** The mail catcher. */
export const MAILPIT = setting("E2E_NEW_MAIL_URL", "http://localhost:8425");

/** The account of the operator that the start script made, with the secret of their second step. */
export const OPERATOR = {
  email: setting("E2E_NEW_OPERATOR_EMAIL"),
  password: setting("E2E_NEW_OPERATOR_PASSWORD"),
  secret: setting("E2E_NEW_OPERATOR_SECRET"),
};
