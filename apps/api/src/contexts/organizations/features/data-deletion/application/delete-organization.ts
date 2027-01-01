import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { suspended } from "@/shared/authentication/organization-standings.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { OrganizationSuspended } from "../../../shared/integration-events.js";
import { OrganizationNotFoundError } from "../../../shared/organization.errors.js";
import { OrganizationSuspensions } from "../../organization-standing/index.js";
import { OrganizationRecords } from "./ports/organization-records.js";

/** Switches an organization off for its owner. Access ends with this transaction; `RemoveOrganizations` takes the data away later. */
@Injectable()
export class DeleteOrganization {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly organizations: OrganizationRecords,
    private readonly suspensions: OrganizationSuspensions,
    private readonly audit: AuditLog,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * @throws OrganizationNotFoundError when it isn't the active organization of the caller, or was deleted already.
   * @throws ForbiddenError when the caller is no owner any more.
   * @throws RefusedCallerError when it is suspended.
   */
  async run(caller: MemberCaller, id: string): Promise<void> {
    if (id !== caller.organizationId) throw new OrganizationNotFoundError();
    await this.uow.runFor(id, async () => {
      const organization = await this.organizations.lock(id);
      if (organization === undefined || organization.deletedAt !== undefined)
        throw new OrganizationNotFoundError();
      // The guard asked for both already. The role may have changed since, and the standing it remembers for a while.
      if ((await this.organizations.roleOf(id, caller.id)) !== "OWNER")
        throw new ForbiddenError();
      if ((await this.suspensions.suspensionOf(id)) !== undefined)
        throw suspended();
      const at = new Date();
      await this.organizations.switchOff(id, at);
      // What runs or waits for it ends, as when it is suspended.
      await this.events.publishReliably([
        new OrganizationSuspended(id, at.toISOString()),
      ]);
      await this.audit.record({
        action: "organization.deleted",
        target: { type: "organization", id },
        metadata: { name: organization.name, slug: organization.slug },
      });
    });
    await this.suspensions.forgetStanding(id);
  }
}
