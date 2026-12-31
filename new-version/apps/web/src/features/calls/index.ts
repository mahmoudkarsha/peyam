/** Loads the page when its address is opened. */
export const loadCallsPage = async () => ({
  Component: (await import("./presentation/calls-page")).CallsPage,
});
