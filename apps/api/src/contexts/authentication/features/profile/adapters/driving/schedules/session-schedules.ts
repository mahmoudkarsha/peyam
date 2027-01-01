import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import { SessionService } from "../../../application/session.service.js";

/** The work at fixed times. */
@Injectable()
export class SessionSchedules implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly sessions: SessionService,
  ) {}

  onModuleInit(): void {
    this.jobs.schedule(
      { name: "delete-ended-sessions", pattern: "25 * * * *" },
      async () => this.sessions.deleteEnded(),
    );
  }
}
