export { AppMenu } from "./presentation/app-menu";

/** Loads the page when its address is opened. */
export const loadOverviewPage = async () => ({
  Component: (await import("./presentation/overview-page")).OverviewPage,
});
