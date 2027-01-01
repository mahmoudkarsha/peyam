import { Injectable } from "@nestjs/common";
import { removeRows } from "@/shared/database/remove-rows.js";
import type { UnitOfWork } from "@/shared/database/unit-of-work.js";

/** What one step of a removal did. */
export interface Purged {
  readonly removed: number;
  /** Something has to end first, or is left for later. */
  readonly waiting: boolean;
}

/**
 * Whoever keeps data of organizations. `purge` opens its own transactions, does one small step, and does no harm when it is called
 * again: two servers can call it at the same moment.
 */
export interface DataOwner {
  /** Unique. It is in the logs and in the note about what failed. */
  readonly name: string;
  /** For what nobody writes any more once the organization is gone. All others are asked 15 minutes after the deletion. */
  readonly startsAtOnce?: boolean;
  /**
   * Removes some of what is left. Called again until it removes nothing and waits for nothing.
   *
   * @param ageMs - How long ago the deletion was.
   */
  purge(organizationId: string, ageMs: number): Promise<Purged>;
}

/** How many rows of a table go in one step. */
const ROWS_AT_ONCE = 200;

/**
 * Everybody who keeps data of organizations. This area can't ask the others, so each of them adds itself in an `onModuleInit`. A
 * test compares them with all tables of the database.
 */
@Injectable()
export class DataOwners {
  private readonly owners = new Map<string, DataOwner>();

  add(owner: DataOwner): void {
    if (this.owners.has(owner.name))
      throw new Error(`There are two data owners named ${owner.name}`);
    this.owners.set(owner.name, owner);
  }

  /** In the order in which they were added. */
  all(): readonly DataOwner[] {
    return [...this.owners.values()];
  }
}

/** The tables of an owner whose rows simply go. What belongs to them by a foreign key goes with them. */
export interface OwnedTables {
  readonly name: string;
  /** In this order: a table is only touched when nothing is left of those before it, because they can refer to it. */
  readonly tables: readonly string[];
}

/** An owner that has nothing to wait for. */
export function ownerOfTables(uow: UnitOfWork, owned: OwnedTables): DataOwner {
  return {
    name: owned.name,
    purge: async (organizationId) =>
      uow.runFor(organizationId, async () => ({
        removed: await removeSome(uow, owned, organizationId),
        waiting: false,
      })),
  };
}

async function removeSome(
  uow: UnitOfWork,
  { tables }: OwnedTables,
  organizationId: string,
): Promise<number> {
  let removed = 0;
  for (const table of tables) {
    // oxlint-disable-next-line no-await-in-loop -- the next table only when this one is empty
    const rows = await removeRows(uow, table, organizationId, ROWS_AT_ONCE);
    removed += rows;
    if (rows === ROWS_AT_ONCE) break;
  }
  return removed;
}
