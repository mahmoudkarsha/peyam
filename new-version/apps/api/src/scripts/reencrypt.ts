import { commandSettings } from "@/config/command.config.js";
import { ENCRYPTED_COLUMNS } from "@/shared/encryption/encrypted-columns.js";
import { reencryptDatabase } from "@/shared/encryption/reencrypt-command.js";
import type { ReencryptionResult } from "@/shared/encryption/reencrypt.js";
import { safeError } from "@/shared/logging/safe-error.js";

/** Writes every encrypted value again with the current key, and says when the old key can go (SEC-PII-03c): `reencrypt` */
async function main(): Promise<void> {
  const settings = commandSettings();
  const results = await reencryptDatabase({
    databaseUrl: settings.get("DATABASE_URL", { infer: true }),
    keys: settings.get("ENCRYPTION_KEYS", { infer: true }),
    columns: ENCRYPTED_COLUMNS,
  });
  for (const result of results) report(result);
  const left = results.reduce((sum, result) => sum + result.left, 0);
  if (left > 0) process.exitCode = 1;
  log(
    left === 0 ? "INFO" : "ERROR",
    left === 0
      ? "the older keys aren't needed any more"
      : "some values still need an older key",
    { left },
  );
}

/** The IDs of rows that no key can read, but never what is in them. */
function report({ unreadable, ...result }: ReencryptionResult): void {
  log(
    unreadable.length === 0 ? "INFO" : "ERROR",
    "a column was encrypted again",
    { ...result, unreadable },
  );
}

function log(level: "INFO" | "ERROR", message: string, more: object): void {
  process.stdout.write(`${JSON.stringify({ level, message, ...more })}\n`);
}

try {
  await main();
} catch (error) {
  log("ERROR", "the encryption with the new key stopped", {
    err: safeError(error),
  });
  process.exitCode = 1;
}
