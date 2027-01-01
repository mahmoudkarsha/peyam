export { useIsReadOnly } from "./data/plan-queries";
export { PlanNotices } from "./presentation/plan-notices";
export { ReadOnlyHint } from "./presentation/read-only-hint";

/** Loads the page when its address is opened. */
export const loadPlanPage = async () => ({
  Component: (await import("./presentation/plan-page")).PlanPage,
});
