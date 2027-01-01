import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import { CustomerDeletion } from "../../../application/customer-deletion.js";
import { TELL_ORGANIZATION_CLOSED } from "../../../application/ports/closing-news.js";

/** Does the job {@link TELL_ORGANIZATION_CLOSED}. It opens the transaction of the organization itself. */
@Injectable()
export class TellOrganizationClosedConsumer implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly customers: CustomerDeletion,
  ) {}

  onModuleInit(): void {
    this.jobs.receiveLong(TELL_ORGANIZATION_CLOSED, async ({ subject }) => {
      await this.customers.tellClosed(subject);
    });
  }
}
