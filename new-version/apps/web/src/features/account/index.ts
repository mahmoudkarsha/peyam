/** Loads the page when its address is opened. */
export const loadAccountPage = async () => ({
  Component: (await import("./presentation/account-page")).AccountPage,
});
