export { useCustomerSubscription } from "./data/subscription-queries";
export { CustomerPlanCard } from "./presentation/customer-plan-card";

/** Loads the page when its address is opened. */
export const loadSubscriptionsPage = async () => ({
  Component: (await import("./presentation/subscriptions-page"))
    .SubscriptionsPage,
});
