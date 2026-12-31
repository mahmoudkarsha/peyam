import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type RequestContext,
  requestContext,
} from "@/shared/security-events/security-events.js";
import { type AuditActor, type AuditEntry, AuditLog } from "./audit-log.js";

/** Writes into the table `audit_log`. */
@Injectable()
export class DbAuditLog extends AuditLog {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async record(entry: AuditEntry): Promise<void> {
    const request = requestContext();
    const actor = loggedIn(request) ?? entry.actor;
    if (actor === undefined)
      throw new Error(`Nobody says who did "${entry.action}". Give an actor`);
    await this.uow.query(
      `insert into audit_log (id, organization_id, actor_type, actor_id, action, about_type, about_id, before, after, ip, in_console)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        randomUUIDv7(),
        this.uow.organizationId ?? null,
        actor.type,
        actor.id ?? null,
        entry.action,
        entry.target?.type ?? null,
        entry.target?.id ?? null,
        json(entry.before),
        json(entry.metadata),
        request?.clientAddress ?? null,
        request?.inConsole ?? false,
      ],
    );
  }
}

/** The person of this request. */
function loggedIn(request: RequestContext | undefined): AuditActor | undefined {
  return request?.userId === undefined
    ? undefined
    : { type: "USER", id: request.userId };
}

function json(details: object | undefined): string | null {
  return details === undefined ? null : JSON.stringify(details);
}
