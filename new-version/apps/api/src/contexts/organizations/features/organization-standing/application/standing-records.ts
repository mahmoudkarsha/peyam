import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { OrganizationSuspended } from "../../../shared/integration-events.js";
import {
  OrganizationWasSuspended,
  type StandingEvent,
} from "../domain/standing.events.js";

/** Writes what happened to the standing into the audit log, and tells other areas. In the transaction of the change. */
@Injectable()
export class StandingRecords {
  constructor(
    private readonly audit: AuditLog,
    private readonly events: EventPublisher,
  ) {}

  async write(organizationId: string, event: StandingEvent): Promise<void> {
    const target = { type: "organization", id: organizationId };
    if (!(event instanceof OrganizationWasSuspended)) {
      await this.audit.record({ action: "organization.unsuspended", target });
      return;
    }
    await this.audit.record({
      action: "organization.suspended",
      target,
      metadata: { reason: event.reason },
    });
    await this.events.publishReliably([
      new OrganizationSuspended(organizationId, event.at.toISOString()),
    ]);
  }
}
