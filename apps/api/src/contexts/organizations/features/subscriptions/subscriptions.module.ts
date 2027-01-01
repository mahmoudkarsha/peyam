import { Module, type OnModuleInit } from "@nestjs/common";
import { ReadOnlyCheck } from "@/shared/authorization/read-only.js";
import { EmailModule } from "@/shared/email/email.module.js";
import { DbPaymentRepository } from "./adapters/driven/persistence/db-payment.repository.js";
import { DbPlanRepository } from "./adapters/driven/persistence/db-plan.repository.js";
import { DbSubscriptionRepository } from "./adapters/driven/persistence/db-subscription.repository.js";
import { OutboxPlanMail } from "./adapters/driven/persistence/outbox-plan-mail.js";
import { OutboxPlanTasks } from "./adapters/driven/persistence/outbox-plan-tasks.js";
import { EnvContactSettings } from "./adapters/driven/settings/env-contact-settings.js";
import { SendPlanEmailConsumer } from "./adapters/driving/messaging/send-plan-email.consumer.js";
import { TellPlanChangeConsumer } from "./adapters/driving/messaging/tell-plan-change.consumer.js";
import { SubscriptionSchedules } from "./adapters/driving/schedules/subscription-schedules.js";
import { SubscriptionController } from "./adapters/driving/web/subscription.controller.js";
import { CustomerStorage } from "./application/customer-storage.js";
import { OrganizationPlan } from "./application/organization-plan.js";
import { OwnSubscription } from "./application/own-subscription.js";
import { Payments } from "./application/payments.js";
import { PeopleLimit } from "./application/people-limit.js";
import { PlanChangeNews } from "./application/plan-change-news.js";
import { PlanLetters } from "./application/plan-letters.js";
import { Plans } from "./application/plans.js";
import { ContactSettings } from "./application/ports/contact.js";
import { PaymentRepository } from "./application/ports/payment.repository.js";
import { PlanMail } from "./application/ports/plan-mail.js";
import { PlanRepository } from "./application/ports/plan.repository.js";
import { PlanTasks } from "./application/ports/plan-tasks.js";
import { SubscriptionRepository } from "./application/ports/subscription.repository.js";
import { SubscriptionDates } from "./application/subscription-dates.js";
import { SubscriptionKeeper } from "./application/subscription-keeper.js";
import { Subscriptions } from "./application/subscriptions.js";

/** Binds every port to its adapter (DES-HEX-02c), and tells the guards how to ask whether a plan has ended. */
@Module({
  imports: [EmailModule],
  controllers: [SubscriptionController],
  providers: [
    Plans,
    Subscriptions,
    Payments,
    SubscriptionKeeper,
    SubscriptionDates,
    OwnSubscription,
    OrganizationPlan,
    PeopleLimit,
    CustomerStorage,
    PlanLetters,
    PlanChangeNews,
    SendPlanEmailConsumer,
    TellPlanChangeConsumer,
    SubscriptionSchedules,
    { provide: PlanRepository, useClass: DbPlanRepository },
    { provide: SubscriptionRepository, useClass: DbSubscriptionRepository },
    { provide: PaymentRepository, useClass: DbPaymentRepository },
    { provide: PlanMail, useClass: OutboxPlanMail },
    { provide: PlanTasks, useClass: OutboxPlanTasks },
    { provide: ContactSettings, useClass: EnvContactSettings },
  ],
  exports: [
    Plans,
    Subscriptions,
    Payments,
    OrganizationPlan,
    PeopleLimit,
    CustomerStorage,
    PlanLetters,
  ],
})
export class SubscriptionsModule implements OnModuleInit {
  constructor(
    private readonly check: ReadOnlyCheck,
    private readonly plan: OrganizationPlan,
  ) {}

  onModuleInit(): void {
    this.check.askWith(
      async (organizationId) => (await this.plan.of(organizationId)).isReadOnly,
    );
  }
}
