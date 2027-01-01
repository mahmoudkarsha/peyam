import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import { AccountInvitationService } from "../../../application/account-invitation.service.js";

/** The work at fixed times. */
@Injectable()
export class AccountInvitationSchedules implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly invitations: AccountInvitationService,
  ) {}

  onModuleInit(): void {
    this.jobs.schedule(
      { name: "delete-old-account-invitations", pattern: "35 3 * * *" },
      async () => this.invitations.deleteOld(new Date()),
    );
  }
}
