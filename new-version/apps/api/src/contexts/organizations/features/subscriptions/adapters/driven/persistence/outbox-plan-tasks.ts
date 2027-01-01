import { Injectable } from "@nestjs/common";
import { Outbox } from "@/shared/messaging/outbox.js";
import {
  PlanTasks,
  TELL_PLAN_CHANGE,
} from "../../../application/ports/plan-tasks.js";

/** Saves a job, with the change that it belongs to. */
@Injectable()
export class OutboxPlanTasks extends PlanTasks {
  constructor(private readonly outbox: Outbox) {
    super();
  }

  async tellOrganizations(customerId: string): Promise<void> {
    await this.outbox.add({
      kind: "job",
      name: TELL_PLAN_CHANGE,
      subject: customerId,
      data: {},
    });
  }
}
