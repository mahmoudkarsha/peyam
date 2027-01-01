/** What was still running when something was deleted has stopped writing after this time. */
export const SETTLE_MS = 15 * 60_000;
/** After this time somebody has to look at it. */
export const OVERDUE_MS = 24 * 60 * 60_000;

const LONGEST_NOTE = 1000;

/** What a deletion is made of. */
export interface DeletionState {
  readonly id: string;
  readonly organizationId: string;
  readonly requestedAt: Date;
  readonly completedAt?: Date | undefined;
  /** Why the last pass didn't finish, or why nothing was removed. */
  readonly lastError?: string | undefined;
}

/** What failed in a pass: the name of the owner, and why. */
export interface OwnerFailure {
  readonly owner: string;
  readonly reason: string;
}

/** An organization was deleted, and its data has to go. Open until a pass finds nothing any more. */
export class Deletion {
  private constructor(private current: DeletionState) {}

  static request(
    of: Pick<DeletionState, "id" | "organizationId">,
    at: Date,
  ): Deletion {
    return new Deletion({ ...of, requestedAt: at });
  }

  /** One that was made before. */
  static restore(state: DeletionState): Deletion {
    return new Deletion(state);
  }

  get state(): DeletionState {
    return this.current;
  }

  get isOpen(): boolean {
    return this.current.completedAt === undefined;
  }

  ageAt(now: Date): number {
    return now.getTime() - this.current.requestedAt.getTime();
  }

  isSettledAt(now: Date): boolean {
    return this.ageAt(now) >= SETTLE_MS;
  }

  /** Nothing is left. */
  complete(at: Date): void {
    this.current = { ...this.current, completedAt: at, lastError: undefined };
  }

  /** It exists, so its data stays. */
  closeUntouched(at: Date): void {
    this.current = {
      ...this.current,
      completedAt: at,
      lastError: "Nothing was removed: it exists.",
    };
  }

  /** The pass ended, and the next one goes on. Without failures, there is only more to do. */
  goOnLater(failures: readonly OwnerFailure[]): void {
    const note = failures
      .map(({ owner, reason }) => `${owner}: ${reason}`)
      .join("; ");
    this.current = {
      ...this.current,
      lastError: note === "" ? undefined : note.slice(0, LONGEST_NOTE),
    };
  }
}
