export { CustomerPaymentsCard } from "./presentation/customer-payments-card";

/** Loads the page when its address is opened. */
export const loadPaymentsPage = async () => ({
  Component: (await import("./presentation/payments-page")).PaymentsPage,
});
