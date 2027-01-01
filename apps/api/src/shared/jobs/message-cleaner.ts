import { Injectable, type OnModuleInit } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { BullmqBroker } from "@/shared/messaging/bullmq/bullmq-broker.js";
import { Jobs } from "./jobs.js";

const HOUR_MS = 3_600_000;
/** The links in these messages open accounts, so they go much sooner, also when they failed (DES-MAIL-05c). */
const WITH_A_SECRET = [
  "api.send-login-email",
  "api.send-account-invitation",
  "api.send-organization-invitation",
];

/**
 * Deletes messages that nobody needs any more. A message that was received stays noted for a month: by then nothing sends it again.
 */
@Injectable()
export class MessageCleaner implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly uow: UnitOfWork,
    private readonly broker: BullmqBroker,
  ) {}

  onModuleInit(): void {
    this.jobs.schedule(
      { name: "delete-old-messages", pattern: "15 * * * *" },
      async () => this.clean(),
    );
  }

  async clean(): Promise<void> {
    await Promise.all(
      WITH_A_SECRET.map(async (type) =>
        this.broker.deleteFailed(type, HOUR_MS),
      ),
    );
    await this.uow.run(async () => {
      await this.uow.query(
        `delete from outbox where processed_at < now() - interval '1 hour'
           and type in (select jsonb_array_elements_text($1::jsonb))`,
        [JSON.stringify(WITH_A_SECRET)],
      );
      await this.uow.query(
        "delete from outbox where processed_at < now() - interval '7 days'",
      );
      await this.uow.query(
        "delete from inbox where received_at < now() - interval '30 days'",
      );
    });
  }
}
