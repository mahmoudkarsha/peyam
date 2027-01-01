import type { EntityManager } from "@mikro-orm/postgresql";
import { UnitOfWork } from "./unit-of-work.js";

/**
 * For `domain: rich` and `ddd`. The work gets nothing to query with: inside it, the `EntityManager` that repositories were
 * given is the one of this transaction.
 */
export class MikroOrmUnitOfWork extends UnitOfWork {
  private readonly em: EntityManager;

  constructor(em: EntityManager) {
    super();
    this.em = em;
  }

  protected async begin<Result>(work: () => Promise<Result>): Promise<Result> {
    // `run()` joins open work by itself, so whoever gets here wants a transaction of their own. Without the fork, MikroORM finds the
    // open one, which `outside()` can't hide from it, and makes only a savepoint in it.
    return this.em.fork().transactional(async () => work());
  }

  protected async execute<Row>(
    _tx: undefined,
    text: string,
    values: readonly unknown[],
  ): Promise<Row[]> {
    // MikroORM writes values as `?`, in the order in which they come.
    const inOrder: unknown[] = [];
    const statement = text.replaceAll(/\$(\d+)/g, (_match, number: string) => {
      inOrder.push(values[Number(number) - 1]);
      return "?";
    });
    return this.em.execute<Row[]>(statement, inOrder);
  }
}
