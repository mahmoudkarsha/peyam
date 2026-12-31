import { Injectable, Logger } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { DataOwners } from "../../../shared/data-owners.js";
import { type Deletion, OVERDUE_MS } from "../domain/deletion.js";
import { reasonOf } from "./failure-reason.js";
import { type Claim, DeletionRepository } from "./ports/deletion.repository.js";
import { OrganizationRecords } from "./ports/organization-records.js";

/** A worker that stopped in the middle gives its deletion free after this time. */
const CLAIM_MS = 5 * 60_000;
/** How long one deletion gets in a pass, so that a large one doesn't keep the others waiting. */
const TIME_FOR_ONE_MS = 60_000;
const OVERDUE_IN_LOG = 100;

/** What all owners did together in one round. */
interface Round {
  readonly removed: number;
  readonly waiting: boolean;
}

/**
 * Removes the data of what was deleted. Every minute, and in small steps that are saved one by one: a pass that is stopped goes on
 * where it was.
 */
@Injectable()
export class PurgeDeletedData {
  private readonly logger = new Logger(PurgeDeletedData.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly deletions: DeletionRepository,
    private readonly owners: DataOwners,
    private readonly organizations: OrganizationRecords,
    private readonly uow: UnitOfWork,
  ) {}

  /** One pass over all open deletions. */
  async run(): Promise<void> {
    const had: string[] = [];
    let claim = await this.claim(had);
    while (claim !== undefined) {
      const { deletion } = claim;
      had.push(deletion.state.id);
      // One after the other. A second server takes the others meanwhile.
      // oxlint-disable-next-line no-await-in-loop
      await this.workOn(claim);
      // oxlint-disable-next-line no-await-in-loop
      claim = await this.claim(had);
    }
  }

  /** Tells the operators which deletions should have ended long ago. */
  async reportOverdue(): Promise<void> {
    const before = new Date(Date.now() - OVERDUE_MS);
    const overdue = await this.uow.run(async () =>
      this.deletions.openSince(before, OVERDUE_IN_LOG),
    );
    for (const { state } of overdue)
      this.logger.error(state, "the data of a deletion is still not removed");
  }

  private async claim(had: readonly string[]): Promise<Claim | undefined> {
    const now = new Date();
    const until = new Date(now.getTime() + CLAIM_MS);
    return this.uow.run(async () => this.deletions.claim(now, until, had));
  }

  private async workOn(claim: Claim): Promise<void> {
    const { deletion } = claim;
    let mine: Claim | undefined = claim;
    if (await this.stillExists(deletion)) {
      deletion.closeUntouched(new Date());
      this.logger.error(
        deletion.state,
        "a deletion was closed: the organization exists",
      );
    } else mine = await this.removeSome(claim);
    if (mine === undefined) return;
    const last = mine;
    await this.uow.run(async () => this.deletions.release(last));
  }

  private async stillExists({ state }: Deletion): Promise<boolean> {
    return this.uow.run(async () =>
      this.organizations.exists(state.organizationId),
    );
  }

  /** @returns Undefined when another worker has the deletion by now: this one took too long. */
  private async removeSome(claim: Claim): Promise<Claim | undefined> {
    const { deletion } = claim;
    const deadline = Date.now() + TIME_FOR_ONE_MS;
    const failed = new Map<string, string>();
    let mine: Claim | undefined = claim;
    let round: Round;
    do {
      // oxlint-disable-next-line no-await-in-loop -- one step after the other
      round = await this.round(deletion, failed);
      // oxlint-disable-next-line no-await-in-loop
      mine = await this.keep(mine);
    } while (mine !== undefined && round.removed > 0 && Date.now() < deadline);
    if (round.removed === 0 && !round.waiting && failed.size === 0)
      deletion.complete(new Date());
    else
      deletion.goOnLater(
        [...failed].map(([owner, reason]) => ({ owner, reason })),
      );
    return mine;
  }

  /** One step of every owner. One that fails stops no other, and gets its next turn in the next pass. */
  private async round(
    deletion: Deletion,
    failed: Map<string, string>,
  ): Promise<Round> {
    const { organizationId } = deletion.state;
    const now = new Date();
    let [removed, waiting] = [0, false];
    for (const owner of this.owners.all()) {
      if (failed.has(owner.name)) continue;
      if (owner.startsAtOnce !== true && !deletion.isSettledAt(now)) {
        waiting = true;
        continue;
      }
      try {
        // oxlint-disable-next-line no-await-in-loop -- one after the other
        const step = await owner.purge(organizationId, deletion.ageAt(now));
        removed += step.removed;
        waiting ||= step.waiting;
      } catch (error) {
        failed.set(owner.name, reasonOf(error));
        this.logger.error(
          { err: error, owner: owner.name, organizationId },
          "the data of a deletion could not be removed",
        );
      }
    }
    return { removed, waiting };
  }

  private async keep(claim: Claim): Promise<Claim | undefined> {
    const expiresAt = new Date(Date.now() + CLAIM_MS);
    const isMine = await this.uow.run(async () =>
      this.deletions.keep(claim, expiresAt),
    );
    return isMine ? { ...claim, expiresAt } : undefined;
  }
}
