import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { Outbox } from "@/shared/messaging/outbox.js";

/** Which part of the people a job tells, and whether it tries again. In every job of notifications, and only IDs and times. */
export interface Part {
  /** ISO 8601. After that the notification is of no use. */
  readonly until: string;
  /** The last person of the part before. */
  readonly after?: string | undefined;
  /** How many tries there were before this one. */
  readonly tried?: number | undefined;
  /** The registrations that failed in the last try. */
  readonly only?: readonly string[] | undefined;
}

/** A job of notifications. */
export interface NoticeJob<Data extends Part = Part> {
  readonly name: string;
  readonly subject: string;
  readonly data: Data;
}

/** Two more tries and no third one (DES-CALL-02). */
const WAITS_SECONDS = [10, 60] as const;
/** Somebody waits for a phone that rings. */
const WAITS_OF_A_CALL_SECONDS = [2, 5] as const;

/** Whether nobody has to hear of it any more. */
export function isOver({ until }: Part, now = new Date()): boolean {
  return new Date(until) <= now;
}

/** When something that happens now is of no use any more. */
export function inSeconds(seconds: number): string {
  return new Date(Date.now() + seconds * 1000).toISOString();
}

/** Starts the jobs of notifications, and what comes after one of them. */
@Injectable()
export class NoticeJobs {
  constructor(
    private readonly outbox: Outbox,
    private readonly uow: UnitOfWork,
  ) {}

  /** Inside the transaction of what happened, when there is one. */
  async start<Data extends Part>(
    organizationId: string,
    job: NoticeJob<Data>,
    sendAt?: Date,
  ): Promise<void> {
    await this.uow.runFor(organizationId, async () =>
      this.outbox.add({
        kind: "job",
        ...job,
        ...(sendAt !== undefined && { sendAt }),
      }),
    );
  }

  /** The people after this part. Whoever tries again has started them already. */
  async goOn(
    organizationId: string,
    { data, ...job }: NoticeJob,
    next: string | undefined,
  ): Promise<void> {
    if (next === undefined || data.only !== undefined) return;
    await this.start(organizationId, {
      ...job,
      data: { ...data, after: next },
    });
  }

  /** Once more, only for those that failed. Everybody else has it already. */
  async again(
    organizationId: string,
    { data, ...job }: NoticeJob,
    failed: readonly string[],
    { isCall = false } = {},
  ): Promise<void> {
    const tried = data.tried ?? 0;
    const waits = isCall ? WAITS_OF_A_CALL_SECONDS : WAITS_SECONDS;
    const wait = waits[tried];
    if (failed.length === 0 || wait === undefined) return;
    const sendAt = new Date(Date.now() + wait * 1000);
    if (isOver(data, sendAt)) return;
    await this.start(
      organizationId,
      { ...job, data: { ...data, only: failed, tried: tried + 1 } },
      sendAt,
    );
  }
}
