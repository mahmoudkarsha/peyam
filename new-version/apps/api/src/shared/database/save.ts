import {
  OptimisticLockError,
  UniqueConstraintViolationException,
} from "@mikro-orm/core";
import type { EntityManager } from "@mikro-orm/postgresql";
import { ConcurrentChangeError } from "@/shared/errors/shared-errors.js";

/**
 * Writes what a repository changed, still inside the transaction.
 *
 * @throws ConcurrentChangeError when somebody else changed or made the same thing at the same moment (DATA-SCH-07).
 */
export async function save(em: EntityManager): Promise<void> {
  try {
    await em.flush();
  } catch (error) {
    if (
      error instanceof OptimisticLockError ||
      error instanceof UniqueConstraintViolationException
    )
      throw new ConcurrentChangeError({ cause: error });
    throw error;
  }
}
