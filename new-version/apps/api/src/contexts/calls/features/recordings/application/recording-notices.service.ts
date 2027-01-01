import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Locale } from "@/shared/languages/locale.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import {
  CallClients,
  CallMembers,
  CallPolicies,
  type Reader,
} from "../../neighbours/index.js";

/** The job that plans an email about recording for every member, some hundred at a time. */
export const TELL_RECORDING_SWITCHED = "tell-recording-switched";
/** The job that writes one of them. */
export const SEND_RECORDING_SWITCHED = "send-recording-switched";

/** Which change it is about. */
export interface RecordingChange {
  readonly recordingEnabled: boolean;
  readonly changedAt: string;
}

/** The change, and who has an email already. */
export interface TellJob extends RecordingChange {
  readonly after?: string | undefined;
}

/** The change, and who reads of it. */
export interface SendJob extends RecordingChange {
  readonly userId: string;
}

/** Who gets an email, and about which organization. */
export interface MailReader {
  readonly userId: string;
  readonly email: string;
  readonly locale: Locale;
  readonly organization: string;
}

const AT_ONCE = 200;

/** Tells everybody that calls are recorded from now on, or no longer. */
@Injectable()
export class RecordingNotices {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly members: CallMembers,
    private readonly policies: CallPolicies,
    private readonly clients: CallClients,
    private readonly outbox: Outbox,
    private readonly uow: UnitOfWork,
  ) {}

  /** Inside the transaction of the event. */
  async switched(
    organizationId: string,
    { recordingEnabled, changedAt }: RecordingChange,
  ): Promise<void> {
    await this.planTelling({ recordingEnabled, changedAt });
    // The change was saved long ago, and nothing is sent from inside a transaction.
    await this.uow.outside(async () =>
      this.clients.toOrganization(organizationId, {
        type: "RECORDING_NOTICE_CHANGED",
        body: { notice: { status: "PENDING", recordingEnabled, changedAt } },
      }),
    );
  }

  /** Plans the next emails, and then itself. Inside the transaction of the job. */
  async tell(organizationId: string, job: TellJob): Promise<void> {
    if (!(await this.isNewest(organizationId, job))) return;
    const { recordingEnabled, changedAt, after } = job;
    const readers = await this.members.membersAfter(
      organizationId,
      after,
      AT_ONCE,
    );
    for (const { userId } of readers)
      // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
      await this.outbox.add({
        kind: "job",
        name: SEND_RECORDING_SWITCHED,
        subject: userId,
        data: { recordingEnabled, changedAt, userId } satisfies SendJob,
      });
    const last = readers.at(-1);
    if (readers.length === AT_ONCE && last !== undefined)
      await this.planTelling({
        recordingEnabled,
        changedAt,
        after: last.userId,
      });
  }

  /** Undefined when they left, or when it was switched again in the meantime: that change has emails of its own. */
  async readerOf(
    organizationId: string,
    job: SendJob,
  ): Promise<MailReader | undefined> {
    return (await this.isNewest(organizationId, job))
      ? this.reader(
          organizationId,
          await this.members.member(organizationId, job.userId),
        )
      : undefined;
  }

  /** Undefined when they are no owner any more: nobody else reads of a recording. */
  async owner(
    organizationId: string,
    userId: string,
  ): Promise<MailReader | undefined> {
    const owners = await this.members.ownersOf(organizationId);
    return this.reader(
      organizationId,
      owners.find((one) => one.userId === userId),
    );
  }

  private async reader(
    organizationId: string,
    reader: Reader | undefined,
  ): Promise<MailReader | undefined> {
    if (reader === undefined) return undefined;
    const organization = await this.members.nameOf(organizationId);
    return { ...reader, organization };
  }

  private async isNewest(
    organizationId: string,
    { changedAt }: RecordingChange,
  ): Promise<boolean> {
    const { recordingChangedAt } = await this.policies.of(organizationId);
    return recordingChangedAt?.toISOString() === changedAt;
  }

  private async planTelling(data: TellJob): Promise<void> {
    await this.outbox.add({
      kind: "job",
      name: TELL_RECORDING_SWITCHED,
      subject: data.changedAt,
      data,
    });
  }
}
