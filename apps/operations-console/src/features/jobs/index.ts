/** Loads the page when its address is opened. */
export const loadJobsPage = async () => ({
  Component: (await import("./presentation/jobs-page")).JobsPage,
});
