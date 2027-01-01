/**
 * What this folder needs from the project's data access. `UnitOfWork` in `src/shared/database/` is one (TECH-DATA-06), for
 * Drizzle and for MikroORM.
 */
export abstract class Database {
  /** Saves everything that `work` wrote when it ends, and nothing when it throws. Inside other work, it joins that. */
  abstract run<Result>(work: () => Promise<Result>): Promise<Result>;

  /** The same, for the data of one organization. */
  abstract runFor<Result>(
    organizationId: string,
    work: () => Promise<Result>,
  ): Promise<Result>;

  /** Runs `work` as if no transaction was open. */
  abstract outside<Result>(work: () => Result): Result;

  /** The organization of the work that is running. */
  abstract readonly organizationId: string | undefined;

  /** Runs one statement with `$1, $2` in it, in the transaction that is open. Throws when none is. */
  abstract query<Row = unknown>(
    text: string,
    values?: readonly unknown[],
  ): Promise<Row[]>;
}
