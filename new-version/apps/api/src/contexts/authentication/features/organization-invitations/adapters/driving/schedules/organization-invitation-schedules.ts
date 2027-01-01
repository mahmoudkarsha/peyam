import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import { OrganizationInvitationService } from "../../../application/organization-invitation.service.js";

/** The work at fixed times. */
@Injectable()
export class OrganizationInvitationSchedules implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly invitations: OrganizationInvitationService,
  ) {}

  onModuleInit(): void {
    this.jobs.schedule(
      { name: "delete-old-organization-invitations", pattern: "45 3 * * *" },
      async () => this.invitations.deleteOld(new Date()),
    );
  }
}
