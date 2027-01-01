import { Module } from "@nestjs/common";
import {
  OrganizationsAreaModule,
  Payments,
  Plans,
  Subscriptions,
} from "@/contexts/organizations/index.js";
import { CustomerSubscriptionController } from "./adapters/driving/web/customer-subscription.controller.js";
import { PaymentController } from "./adapters/driving/web/payment.controller.js";
import { PlanController } from "./adapters/driving/web/plan.controller.js";
import { PaymentBook } from "./application/ports/payment-book.js";
import { PlanBook } from "./application/ports/plan-book.js";
import { SubscriptionBook } from "./application/ports/subscription-book.js";

/** Binds every port to the class of the area `organizations` that does it. They fit as they are. */
@Module({
  imports: [OrganizationsAreaModule],
  controllers: [
    PlanController,
    CustomerSubscriptionController,
    PaymentController,
  ],
  providers: [
    { provide: PlanBook, useExisting: Plans },
    { provide: SubscriptionBook, useExisting: Subscriptions },
    { provide: PaymentBook, useExisting: Payments },
  ],
})
export class PlansAndPaymentsModule {}
