import type { PoolClient } from "pg";
import { PUBLISH_EVENT } from "@/shared/events/emitter-event-publisher.js";
import { createMessage } from "@/shared/messaging/message.js";

/**
 * Saves an event for the app, as its own `publishReliably` does.
 *
 * @param organizationId - Undefined for an event of no organization.
 */
export async function saveEvent(
  client: PoolClient,
  organizationId: string | undefined,
  event: string,
  values: object,
): Promise<void> {
  const { id, type, subject, data, time } = createMessage("api", {
    kind: "job",
    name: PUBLISH_EVENT,
    subject: event,
    data: { event, values },
  });
  await client.query(
    `insert into outbox (id, kind, type, subject, organization_id, payload, created_at, try_at)
     values ($1, 'job', $2, $3, $4, $5, $6, now())`,
    [id, type, subject, organizationId ?? null, JSON.stringify(data), time],
  );
}
