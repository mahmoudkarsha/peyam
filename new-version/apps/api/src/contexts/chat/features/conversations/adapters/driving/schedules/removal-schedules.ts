import { Injectable, type OnModuleInit } from "@nestjs/common";
import { EachOrganization } from "@/shared/jobs/each-organization.js";
import { Jobs } from "@/shared/jobs/jobs.js";
import { ForgetRemovals } from "../../../application/forget-removals.js";

/** Once a day, at night. */
@Injectable()
export class RemovalSchedules implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly organizations: EachOrganization,
    private readonly removals: ForgetRemovals,
  ) {}

  onModuleInit(): void {
    this.jobs.schedule(
      { name: "forget-conversation-removals", pattern: "40 3 * * *" },
      async () => {
        await this.organizations.run(async (organizationId) =>
          this.removals.run(organizationId),
        );
      },
    );
  }
}
