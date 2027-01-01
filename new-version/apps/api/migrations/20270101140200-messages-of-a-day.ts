import { Migration } from "@mikro-orm/migrations";

/** Counts the messages of the last day without reading all of them, for the numbers of an organization. */
export class MessagesOfADay extends Migration {
  override up(): void {
    this.addSql(`
      create index messages_organization_id_created_at_idx on chat.messages (organization_id, created_at);
    `);
  }
}
