import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { SeenEvents } from "../../../application/ports/seen-events.js";

/** In `calls.media_server_events`. */
@Injectable()
export class DbSeenEvents extends SeenEvents {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async isNew(organizationId: string, key: string): Promise<boolean> {
    const added = await this.uow.query(
      `insert into calls.media_server_events (id, organization_id, event_key) values ($1, $2, $3)
       on conflict (organization_id, event_key) do nothing returning id`,
      [randomUUIDv7(), organizationId, key],
    );
    return added.length > 0;
  }

  async forget(before: Date, limit: number): Promise<number> {
    const removed = await this.uow.query(
      `delete from calls.media_server_events where id in (
         select id from calls.media_server_events where created_at < $1 limit $2) returning id`,
      [before.toISOString(), limit],
    );
    return removed.length;
  }
}
