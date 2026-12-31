import type { Deletion } from "../../domain/deletion.js";

/** A deletion that only this worker works on until `expiresAt`. */
export interface Claim {
  readonly deletion: Deletion;
  readonly expiresAt: Date;
}

/** Keeps the deletions of all organizations. Each call is inside a transaction. */
export abstract class DeletionRepository {
  abstract add(deletion: Deletion): Promise<void>;
  /**
   * The oldest open one that nobody works on.
   *
   * @param except - Those that this pass had already.
   */
  abstract claim(
    now: Date,
    expiresAt: Date,
    except: readonly string[],
  ): Promise<Claim | undefined>;
  /** False when somebody else has it by now. */
  abstract keep(claim: Claim, expiresAt: Date): Promise<boolean>;
  /** Saves what became of it and gives it free, unless somebody else has it by now. */
  abstract release(claim: Claim): Promise<void>;
  /** The open ones that were asked for before this time. */
  abstract openSince(before: Date, limit: number): Promise<Deletion[]>;
}
