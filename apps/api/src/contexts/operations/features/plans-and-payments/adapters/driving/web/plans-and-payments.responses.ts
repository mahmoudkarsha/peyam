import type { Payment } from "../../../application/ports/payment-book.js";
import type { Plan } from "../../../application/ports/plan-book.js";
import type {
  CustomerSubscription,
  Named,
} from "../../../application/ports/subscription-book.js";

/** A plan, as the contract describes it. */
export function toPlanResponse(plan: Plan) {
  const { id, name, description, price, trialDays, limits, retiredAt } = plan;
  return {
    id,
    name,
    ...(description === undefined ? {} : { description }),
    ...(price === undefined ? {} : { price }),
    trialDays,
    limits,
    isVisible: plan.isVisible,
    isDefault: plan.isDefault,
    ...(retiredAt === undefined ? {} : { retiredAt: retiredAt.toISOString() }),
    customerCount: plan.customerCount,
    version: plan.version,
  };
}

/** What a customer has, as the contract describes it for us. */
export function toSubscriptionResponse(subscription: CustomerSubscription) {
  const { customer, plan, nextPlan, usage, note } = subscription;
  return {
    customer: named(customer),
    plan: named(plan),
    ...(nextPlan === undefined ? {} : { nextPlan: named(nextPlan.plan) }),
    paidBy: subscription.paidBy,
    access: subscription.access,
    paidUntil: subscription.endsAt.toISOString(),
    readOnlyFrom: subscription.readOnlyFrom.toISOString(),
    isCancelled: subscription.isCancelled,
    limits: subscription.limits,
    extraLimits: subscription.extraLimits,
    usage: {
      members: usage.members,
      storageBytes: usage.storageBytes,
      storageLevel: subscription.storageLevel,
    },
    ...(note === undefined ? {} : { note }),
  };
}

/** A payment, as the contract describes it. */
export function toPaymentResponse(payment: Payment) {
  const { note, cancelledAt, cancelReason } = payment;
  return {
    id: payment.id,
    customer: named(payment.customer),
    plan: named(payment.plan),
    months: payment.months,
    amountMinor: payment.amountMinor,
    currency: payment.currency,
    receivedOn: payment.receivedOn,
    paidFrom: payment.paidFrom.toISOString(),
    paidUntil: payment.paidUntil.toISOString(),
    ...(note === undefined ? {} : { note }),
    recordedByName: payment.recordedByName,
    ...(cancelledAt === undefined
      ? {}
      : { cancelledAt: cancelledAt.toISOString() }),
    ...(cancelReason === undefined ? {} : { cancelReason }),
    createdAt: payment.createdAt.toISOString(),
  };
}

/** Only these two: what is asked of another area can have more. */
function named({ id, name }: Named): Named {
  return { id, name };
}
