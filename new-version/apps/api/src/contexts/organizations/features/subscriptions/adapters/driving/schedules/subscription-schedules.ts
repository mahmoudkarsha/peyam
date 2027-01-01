import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import { SubscriptionDates } from "../../../application/subscription-dates.js";

/** The work at fixed times. None of it decides what a customer may do. */
@Injectable()
export class SubscriptionSchedules implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly dates: SubscriptionDates,
  ) {}

  onModuleInit(): void {
    this.jobs.schedule(
      { name: "begin-next-plans", pattern: "*/5 * * * *" },
      async () => this.dates.beginNextPlans(),
    );
    // In the morning of most of our customers.
    this.jobs.schedule(
      { name: "remind-of-subscriptions", pattern: "0 6 * * *" },
      async () => this.dates.remind(),
    );
  }
}
