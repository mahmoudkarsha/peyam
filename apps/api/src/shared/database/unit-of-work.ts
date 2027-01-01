import { AsyncLocalStorage } from "node:async_hooks";

interface Open<Tx> {
  tx: Tx;
  organizationId: string | undefined;
  hasEnded: boolean;
}

/**
 * Runs work in one transaction: everything it writes is saved when it ends, and nothing when it throws.
 *
 * Called inside work that is running already, it joins that transaction and opens no second one. So a message, a job and
 * the use case they call are saved together (TECH-DATA-06).
 */
export abstract class UnitOfWork<Tx = void> {
  private readonly open = new AsyncLocalStorage<Open<Tx> | undefined>();

  /** For work that belongs to no organization, or in a project without them. */
  async run<Result>(work: (tx: Tx) => Promise<Result>): Promise<Result> {
    return this.enter(undefined, work);
  }

  /** For work on the data of one organization (TENANT-04). It can't reach the data of another one. */
  async runFor<Result>(
    organizationId: string,
    work: (tx: Tx) => Promise<Result>,
  ): Promise<Result> {
    return this.enter(organizationId, work);
  }

  /**
   * Runs `work` as if no transaction was open. For what only happens to start inside one, such as a connection that is made
   * while a message is sent: everything that arrives over it later would join that transaction.
   */
  outside<Result>(work: () => Result): Result {
    return this.open.run(undefined, work);
  }

  /** The organization of the work that is running. */
  get organizationId(): string | undefined {
    return this.open.getStore()?.organizationId;
  }

  /** Runs one statement with `$1, $2` in it, in the transaction that is open. Throws when none is. */
  async query<Row = unknown>(
    text: string,
    values: readonly unknown[] = [],
  ): Promise<Row[]> {
    const open = this.current();
    if (open === undefined)
      throw new Error(
        "No transaction is open. Call this inside run() or runFor()",
      );
    return this.execute<Row>(open.tx, text, values);
  }

  /** Opens a transaction for `work`. The organization is there when the option needs another connection for it. */
  protected abstract begin<Result>(
    work: (tx: Tx) => Promise<Result>,
    organizationId: string | undefined,
  ): Promise<Result>;

  protected abstract execute<Row>(
    tx: Tx,
    text: string,
    values: readonly unknown[],
  ): Promise<Row[]>;

  /** The first thing in a transaction for an organization. As it is here for `multitenancy: shared-tables`. */
  protected async choose(tx: Tx, organizationId: string): Promise<void> {
    await this.execute(
      tx,
      "select set_config('app.organization_id', $1, true)",
      [organizationId],
    );
  }

  private async enter<Result>(
    organizationId: string | undefined,
    work: (tx: Tx) => Promise<Result>,
  ): Promise<Result> {
    const open = this.current();
    if (open !== undefined) {
      if (
        organizationId === undefined ||
        organizationId === open.organizationId
      )
        return work(open.tx);
      throw new Error(
        "One transaction is for one organization. Start the other work after this one",
      );
    }
    const begun = async (tx: Tx) => {
      const opened = { tx, organizationId, hasEnded: false };
      try {
        return await this.open.run(opened, async () => {
          if (organizationId !== undefined)
            await this.choose(tx, organizationId);
          return work(tx);
        });
      } finally {
        opened.hasEnded = true;
      }
    };
    return this.begin(begun, organizationId);
  }

  private current(): Open<Tx> | undefined {
    const open = this.open.getStore();
    if (open?.hasEnded === true)
      throw new Error(
        "This transaction has ended already. Is an await missing?",
      );
    return open;
  }
}
