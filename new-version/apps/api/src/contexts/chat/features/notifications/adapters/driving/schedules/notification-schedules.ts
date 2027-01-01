import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import { EndedLogins } from "../../../application/ended-logins.js";

/** The work of notifications at fixed times. */
@Injectable()
export class NotificationSchedules implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly ended: EndedLogins,
  ) {}

  onModuleInit(): void {
    this.jobs.schedule(
      { name: "forget-ended-push-logins", pattern: "29 * * * *" },
      async () => this.ended.checkAll(),
    );
  }
}
