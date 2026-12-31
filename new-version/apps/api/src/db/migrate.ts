import { migrationDatabaseUrl } from "@/config/migration.config.js";
import { runMigrations } from "./run-migrations.js";

/** Brings the database up to date, and stops (DEP-MIG-01). */
const count = await runMigrations(migrationDatabaseUrl);
process.stdout.write(
  `${JSON.stringify({ level: "INFO", message: "migrations done", count })}\n`,
);
