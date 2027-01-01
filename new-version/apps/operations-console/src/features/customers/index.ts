/** Loads the page when its address is opened. */
export const loadCustomersPage = async () => ({
  Component: (await import("./presentation/customers-page")).CustomersPage,
});
/** Loads the page when its address is opened. */
export const loadNewCustomerPage = async () => ({
  Component: (await import("./presentation/new-customer-page")).NewCustomerPage,
});
/** Loads the page when its address is opened. */
export const loadCustomerPage = async () => ({
  Component: (await import("./presentation/customer-page")).CustomerPage,
});
