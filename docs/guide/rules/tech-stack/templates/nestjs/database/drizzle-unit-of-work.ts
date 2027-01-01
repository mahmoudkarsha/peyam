import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { UnitOfWork } from "./unit-of-work.js";

/** What a use case queries with: `tx.select()`, `tx.insert(…)`. */
export type Transaction = Parameters<Parameters<NodePgDatabase["transaction"]>[0]>[0];

/** For `domain: simple`. The work gets the transaction to query with. */
export class DrizzleUnitOfWork extends UnitOfWork<Transaction> {
  private readonly db: NodePgDatabase;

  constructor(db: NodePgDatabase) {
    super();
    this.db = db;
  }

  protected async begin<Result>(work: (tx: Transaction) => Promise<Result>): Promise<Result> {
    return this.db.transaction(work);
  }

  protected async execute<Row>(tx: Transaction, text: string, values: readonly unknown[]): Promise<Row[]> {
    // Every second part is the number of a value: "… where id = ", "1", " and …".
    const parts = text
      .split(/\$(\d+)/)
      .map((part, index) => (index % 2 === 0 ? sql.raw(part) : sql`${sql.param(values[Number(part) - 1])}`));
    const { rows } = await tx.execute(sql.join(parts));
    return rows as Row[];
  }
}
