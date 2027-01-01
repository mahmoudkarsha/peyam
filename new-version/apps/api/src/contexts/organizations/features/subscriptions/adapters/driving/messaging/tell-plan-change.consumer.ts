import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import { PlanChangeNews } from "../../../application/plan-change-news.js";
import { TELL_PLAN_CHANGE } from "../../../application/ports/plan-tasks.js";

/** Does the job {@link TELL_PLAN_CHANGE}. It opens a transaction for each organization itself. */
@Injectable()
export class TellPlanChangeConsumer implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly news: PlanChangeNews,
  ) {}

  onModuleInit(): void {
    this.jobs.receiveLong(TELL_PLAN_CHANGE, async ({ subject }) => {
      await this.news.tell(subject);
    });
  }
}
