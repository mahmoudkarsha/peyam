import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { removalDayOf } from "../../../shared/organization-removal.js";
import { Standing, type Suspension } from "../domain/standing.js";
import { StandingRepository } from "./ports/standing.repository.js";
import { StandingReader } from "./standing-reader.js";
import { StandingRecords } from "./standing-records.js";

/** The standing of an organization, as others get it. */
export interface StandingSummary {
  /**
   * Both are missing unless nobody may use it: a super admin suspended it, or its owner deleted it and its data waits for the removal.
   * So whoever asks before they start something refuses both. `deletedAt` and `suspensionOf` tell them apart.
   */
  readonly suspendedAt?: Date;
  readonly suspendedReason?: string;
  readonly deletedAt?: Date;
}

/**
 * Whether an organization may be used, for other areas. Who may call a change is for them to check. Changes are written to the audit log
 * with the caller of the request.
 */
@Injectable()
export class OrganizationSuspensions {
  constructor(
    private readonly standings: StandingRepository,
    private readonly records: StandingRecords,
    private readonly reader: StandingReader,
    private readonly uow: UnitOfWork,
  ) {}

  async get(organizationId: string): Promise<StandingSummary> {
    return this.uow.runFor(organizationId, async () =>
      this.summaryOf(await this.find(organizationId)),
    );
  }

  /** Only what a super admin decided, also for an organization that was deleted after that. */
  async suspensionOf(organizationId: string): Promise<Suspension | undefined> {
    return this.uow.runFor(
      organizationId,
      async () => (await this.find(organizationId)).state.suspension,
    );
  }

  /** After its deletion, or after that was undone: so that the next request sees it. */
  async forgetStanding(organizationId: string): Promise<void> {
    await this.reader.forget(organizationId);
  }

  /** Refuses everybody of the organization from now on. Suspending again replaces the reason. */
  async suspend(
    organizationId: string,
    reason: string,
  ): Promise<StandingSummary> {
    return this.change(organizationId, (standing) => {
      standing.suspend(reason, new Date());
    });
  }

  async unsuspend(organizationId: string): Promise<StandingSummary> {
    return this.change(organizationId, (standing) => {
      standing.lift(new Date());
    });
  }

  private async change(
    organizationId: string,
    apply: (standing: Standing) => void,
  ): Promise<StandingSummary> {
    const summary = await this.uow.runFor(organizationId, async () => {
      // It may have no row yet that could be locked.
      await this.standings.lock(organizationId);
      const standing = await this.find(organizationId);
      apply(standing);
      const happened = standing.takeEvents();
      if (happened.length === 0) return this.summaryOf(standing);
      await this.standings.save(standing);
      for (const event of happened)
        // oxlint-disable-next-line no-await-in-loop -- they share one connection
        await this.records.write(organizationId, event);
      return this.summaryOf(standing);
    });
    await this.reader.forget(organizationId);
    return summary;
  }

  private async find(organizationId: string): Promise<Standing> {
    return (
      (await this.standings.find(organizationId)) ??
      Standing.ofNew(organizationId)
    );
  }

  private async summaryOf({ state }: Standing): Promise<StandingSummary> {
    const { organizationId, suspension } = state;
    const deletedAt = await this.standings.deletedAt(organizationId);
    return {
      ...refusalOf(suspension, deletedAt),
      ...(deletedAt === undefined ? {} : { deletedAt }),
    };
  }
}

/** Both reasons, when there are two: a super admin has to see each. */
function refusalOf(
  suspension: Suspension | undefined,
  deletedAt: Date | undefined,
): Pick<StandingSummary, "suspendedAt" | "suspendedReason"> {
  const reasons = [
    ...(suspension === undefined ? [] : [suspension.reason]),
    ...(deletedAt === undefined
      ? []
      : [
          `An owner deleted it. Its data is removed on ${removalDayOf(deletedAt)}.`,
        ]),
  ];
  const since = suspension?.at ?? deletedAt;
  return since === undefined
    ? {}
    : { suspendedAt: since, suspendedReason: reasons.join(" ") };
}
