/** Loads the page when its address is opened. */
export const loadPlansPage = async () => ({
  Component: (await import("./presentation/plans-page")).PlansPage,
});
export { usePlans } from "./data/plan-queries";
