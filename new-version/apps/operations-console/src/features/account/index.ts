/** Loads the page when its address is opened. */
export const loadAccountPage = async () => ({
  Component: (await import("./presentation/account-page")).AccountPage,
});
/** Loads the page when its address is opened. */
export const loadSecondStepPage = async () => ({
  Component: (await import("./presentation/second-step-page")).SecondStepPage,
});
