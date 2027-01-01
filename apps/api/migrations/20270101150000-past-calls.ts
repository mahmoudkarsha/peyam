import { Migration } from "@mikro-orm/migrations";

/** For the list of the calls that are over: the newest of each conversation, without reading its other messages. */
export class PastCalls extends Migration {
  override up(): void {
    this.addSql(`
      create index messages_organization_id_conversation_id_created_at_call_idx
        on chat.messages (organization_id, conversation_id, created_at desc, id desc)
        where call_id is not null and deleted_at is null;
    `);
  }
}
