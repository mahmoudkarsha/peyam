import type { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { EncryptedColumn } from "./encrypted-columns.js";
import { DecryptionError, type SecretBox } from "./secret-box.js";

const BATCH_SIZE = 200;

/** What happened to one column. */
export interface ReencryptionResult {
  readonly table: string;
  readonly column: string;
  /** Rows written again with the current key. */
  reencrypted: number;
  /** IDs of rows that no key can read. They stay as they are. */
  readonly unreadable: string[];
  /** Rows that still don't have the current key: the unreadable ones, and what was written meanwhile with an older key. */
  left: number;
}

/** What the work needs. */
export interface Reencryption {
  readonly uow: UnitOfWork;
  readonly box: SecretBox;
  readonly columns: readonly EncryptedColumn[];
  readonly organizationIds: readonly string[];
}

/** One column, for one organization or for a table that has none. */
interface Part {
  readonly column: EncryptedColumn;
  readonly organizationId?: string | undefined;
  readonly result: ReencryptionResult;
}

interface StoredRow {
  readonly id: string;
  readonly stored: string;
}

/**
 * Writes every value of an older key again with the current one (SEC-PII-03c). It can run while the app is up, be stopped
 * and be run again.
 */
export async function reencrypt(
  work: Reencryption,
): Promise<ReencryptionResult[]> {
  const results: ReencryptionResult[] = [];
  for (const column of work.columns) {
    const { table, column: name } = column;
    const counts = { reencrypted: 0, unreadable: [], left: 0 };
    const result = { table, column: name, ...counts };
    const owners = column.isPerOrganization
      ? work.organizationIds
      : [undefined];
    for (const organizationId of owners) {
      // One after the other, so that the run never takes more than one connection from the app.
      // oxlint-disable-next-line no-await-in-loop
      await reencryptPart(work, { column, organizationId, result });
    }
    results.push(result);
  }
  return results;
}

async function reencryptPart(work: Reencryption, part: Part): Promise<void> {
  let after: string | undefined;
  do {
    const from: string | undefined = after;
    // oxlint-disable-next-line no-await-in-loop -- each batch starts where the one before ended
    after = await inTransaction(work, part, async () =>
      reencryptBatch(work, part, from),
    );
  } while (after !== undefined);
  part.result.left += await inTransaction(work, part, async () =>
    countOutdated(work, part),
  );
}

async function inTransaction<Result>(
  { uow }: Reencryption,
  { organizationId }: Part,
  run: () => Promise<Result>,
): Promise<Result> {
  return organizationId === undefined
    ? uow.run(run)
    : uow.runFor(organizationId, run);
}

/** The names come from the list in the code, never from a request, so they may stand in the statement. */
function outdated({ box }: Reencryption, { column, organizationId }: Part) {
  const values: unknown[] = [`${box.currentPrefix}%`];
  let where = `${column.column} is not null and ${column.column} not like $1`;
  if (organizationId !== undefined) {
    values.push(organizationId);
    where += " and organization_id = $2";
  }
  return { where, values };
}

/** @returns The ID after which the next batch starts, or nothing when this was the last one. */
async function reencryptBatch(
  work: Reencryption,
  part: Part,
  after: string | undefined,
): Promise<string | undefined> {
  const outdatedRows = outdated(work, part);
  let { where } = outdatedRows;
  const values = [...outdatedRows.values];
  // The first batch has no lower end: an ID can be a text, and no text is before all of them.
  if (after !== undefined) {
    values.push(after);
    where += ` and id > $${String(values.length)}`;
  }
  values.push(BATCH_SIZE);
  const { table, column } = part.column;
  const rows = await work.uow.query<StoredRow>(
    `select id, ${column} as stored from ${table} where ${where}
     order by id limit $${String(values.length)}`,
    values,
  );
  for (const row of rows) {
    // oxlint-disable-next-line no-await-in-loop -- one connection, one statement at a time
    await reencryptRow(work, part, row);
  }
  return rows.length < BATCH_SIZE ? undefined : rows.at(-1)?.id;
}

async function reencryptRow(
  { uow, box }: Reencryption,
  { column: { table, column }, organizationId, result }: Part,
  { id, stored }: StoredRow,
): Promise<void> {
  const place = { table, column, id, organizationId };
  let sealed: string;
  try {
    sealed = box.seal(box.open(stored, place), place);
  } catch (error) {
    if (!(error instanceof DecryptionError)) throw error;
    result.unreadable.push(id);
    return;
  }
  // Only the text that was read: a value that somebody saved meanwhile stays.
  const changed = await uow.query(
    `update ${table} set ${column} = $1 where id = $2 and ${column} = $3 returning id`,
    [sealed, id, stored],
  );
  result.reencrypted += changed.length;
}

async function countOutdated(work: Reencryption, part: Part): Promise<number> {
  const { where, values } = outdated(work, part);
  const [row] = await work.uow.query<{ left: number }>(
    `select count(*)::int as "left" from ${part.column.table} where ${where}`,
    values,
  );
  return row?.left ?? 0;
}
