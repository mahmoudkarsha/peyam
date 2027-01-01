import type { Stored } from "../../domain/storage-room.js";

/** How much each organization has stored: one row, changed with every file. Every call is inside `runFor(organizationId, …)`. */
export abstract class StorageLedger {
  abstract find(organizationId: string): Promise<Stored>;
  /** The same, and everybody else who stores or deletes something there waits until the transaction ends. */
  abstract hold(organizationId: string): Promise<Stored>;
  /** Adds these bytes, or takes them away when they are negative. */
  abstract change(organizationId: string, by: Partial<Stored>): Promise<void>;
  abstract remove(organizationId: string): Promise<void>;
}
