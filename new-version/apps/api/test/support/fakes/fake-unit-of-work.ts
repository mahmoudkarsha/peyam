import { UnitOfWork } from "@/shared/database/unit-of-work.js";

/** Runs the work without a database, and knows the organization as the real one does. It takes nothing back when the work fails. */
export class FakeUnitOfWork extends UnitOfWork {
  /** How many transactions there were. */
  count = 0;

  protected async begin<Result>(work: () => Promise<Result>): Promise<Result> {
    this.count += 1;
    return work();
  }

  protected execute<Row>(): Promise<Row[]> {
    return Promise.resolve([]);
  }
}
