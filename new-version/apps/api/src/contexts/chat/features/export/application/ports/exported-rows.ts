import type { StoredMessage } from "../../../../shared/message.js";

/** A conversation without what belongs to one reader. */
export interface ExportedConversationRow {
  readonly id: string;
  readonly type: "DIRECT" | "GROUP" | "CHANNEL";
  readonly name?: string;
  readonly createdByUserId: string;
  readonly memberCount: number;
  readonly createdAt: Date;
}

/** Reads everything of the organization in parts, each in the order of the IDs. Every call is inside `runFor(organizationId, …)`. */
export abstract class ExportedRows {
  abstract conversations(
    after: string | undefined,
    limit: number,
  ): Promise<ExportedConversationRow[]>;
  abstract messages(
    after: string | undefined,
    limit: number,
  ): Promise<StoredMessage[]>;
}
