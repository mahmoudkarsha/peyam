import { Migration } from "@mikro-orm/migrations";

/** One schema for each area (DATA-NAME-01d). A later area gets a migration of its own like this one. */
const SCHEMAS = ["organizations", "authentication"];

/** Makes the schemas, and lets the app use what later migrations put into them (DATA-NAME-01e). */
export class Areas extends Migration {
  override up(): void {
    for (const schema of SCHEMAS)
      this.addSql(`
        create schema ${schema};
        grant usage on schema ${schema} to peyam_app;
        alter default privileges in schema ${schema} grant select, insert, update, delete on tables to peyam_app;
        alter default privileges in schema ${schema} grant usage, select on sequences to peyam_app;
      `);
  }
}
