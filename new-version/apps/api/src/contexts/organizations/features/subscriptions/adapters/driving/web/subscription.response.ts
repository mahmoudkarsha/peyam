import type { Contact } from "../../../application/ports/contact.js";
import type { PlanRecord } from "../../../application/ports/plan.repository.js";
import type { SubscriptionView } from "../../../application/subscription-view.js";

/** What the owners and admins of a customer see of their own plan, as the contract describes it. Never our note, or what is only agreed with us. */
export function toSubscriptionResponse(
  subscription: SubscriptionView,
  contact: Contact,
) {
  const { plan, paidBy, access, isCancelled, limits, usage } = subscription;
  return {
    plan: { id: plan.id, name: plan.name },
    paidBy,
    access,
    paidUntil: subscription.endsAt.toISOString(),
    readOnlyFrom: subscription.readOnlyFrom.toISOString(),
    isCancelled,
    limits,
    usage: { ...usage, storageLevel: subscription.storageLevel },
    contact: {
      ...(contact.email === undefined ? {} : { email: contact.email }),
      ...(contact.phone === undefined ? {} : { phone: contact.phone }),
    },
  };
}

/** A plan that a customer can ask for, as the contract describes it. */
export function toOfferedPlan(plan: PlanRecord) {
  const { id, name, description, price, limits } = plan;
  return {
    id,
    name,
    ...(description === undefined ? {} : { description }),
    ...(price === undefined ? {} : { price }),
    limits,
  };
}
