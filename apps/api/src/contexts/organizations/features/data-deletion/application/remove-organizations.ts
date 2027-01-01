import { Injectable, Logger } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import {
  OrganizationDeleted,
  PeopleLeftBehind,
} from "../../../shared/integration-events.js";
import {
  REMOVAL_DAYS,
  removalDateOf,
} from "../../../shared/organization-removal.js";
import { OrganizationSuspensions } from "../../organization-standing/index.js";
import { OVERDUE_MS } from "../domain/deletion.js";
import { DeletionRequests } from "./deletion-requests.js";
import {
  OrganizationRecords,
  type SwitchedOffOrganization,
} from "./ports/organization-records.js";

const DAY_MS = 24 * 60 * 60_000;

/** Takes away the organizations that were switched off long enough ago. What they stored goes afterwards. */
@Injectable()
export class RemoveOrganizations {
  private readonly logger = new Logger(RemoveOrganizations.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly organizations: OrganizationRecords,
    private readonly suspensions: OrganizationSuspensions,
    private readonly requests: DeletionRequests,
    private readonly audit: AuditLog,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
  ) {}

  async run(now = new Date()): Promise<void> {
    for (const { id } of await this.dueAt(now)) {
      try {
        // oxlint-disable-next-line no-await-in-loop -- each in a transaction of its own
        await this.remove(id, now);
      } catch (error) {
        this.logger.error(
          { err: error, organizationId: id },
          "a deleted organization could not be removed",
        );
      }
    }
  }

  /** Tells the operators which ones should be gone: something fails, or they are suspended. */
  async reportOverdue(now = new Date()): Promise<void> {
    const overdue = await this.dueAt(new Date(now.getTime() - OVERDUE_MS));
    for (const { id, deletedAt } of overdue)
      this.logger.error(
        { organizationId: id, deletedAt },
        "a deleted organization is still not removed. A suspended one waits until the suspension is lifted",
      );
  }

  private async dueAt(now: Date): Promise<SwitchedOffOrganization[]> {
    const before = new Date(now.getTime() - REMOVAL_DAYS * DAY_MS);
    const found = await this.uow.run(async () =>
      this.organizations.switchedOffBefore(before),
    );
    return found.filter(({ deletedAt }) => isDue(deletedAt, now));
  }

  private async remove(id: string, now: Date): Promise<void> {
    await this.uow.runFor(id, async () => {
      // Another server was faster, or an operator brought it back.
      const organization = await this.organizations.lock(id);
      if (!isDue(organization?.deletedAt, now)) return;
      const isOfDeleted = organization?.customerDeletedAt !== undefined;
      // Somebody looks into it. Its data is still there when they decide. Deleting the whole customer was such a decision.
      if (
        !isDue(organization?.customerDeletedAt, now) &&
        (await this.suspensions.suspensionOf(id)) !== undefined
      )
        return;
      const people = isOfDeleted ? await this.organizations.onlyHere(id) : [];
      await this.requests.note(id, now);
      await this.organizations.remove(id);
      await this.events.publishReliably([
        new OrganizationDeleted(id, now.toISOString()),
        ...people.map((ids) => new PeopleLeftBehind(ids, now.toISOString())),
      ]);
      await this.audit.record({
        action: "organization.removed",
        target: { type: "organization", id },
        actor: { type: "SYSTEM", id: "remove-organizations" },
        metadata: { name: organization?.name, slug: organization?.slug },
      });
    });
  }
}

function isDue(deletedAt: Date | undefined, now: Date): boolean {
  return deletedAt !== undefined && removalDateOf(deletedAt) <= now;
}
