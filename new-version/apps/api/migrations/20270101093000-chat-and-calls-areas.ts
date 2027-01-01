import { Migration } from "@mikro-orm/migrations";

/** The areas of the product itself. Like `20261231090500-areas.ts` (DATA-NAME-01d). */
const SCHEMAS = ["chat", "calls"];

/** Makes the schemas, and lets the app use what later migrations put into them (DATA-NAME-01e). */
export class ChatAndCallsAreas extends Migration {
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
