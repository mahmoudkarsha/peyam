/** What a queue of jobs holds. */
export interface QueueNumbers {
  readonly name: string;
  readonly waiting: number;
  readonly active: number;
  readonly failed: number;
  readonly delayed: number;
}

/** The queues of the platform. */
export abstract class Queues {
  /** Undefined when Redis doesn't answer. */
  abstract numbers(): Promise<QueueNumbers[] | undefined>;
}
