export { targetOfConversation } from "./data/call-queries";
export type { CallTarget } from "./domain/call";
export { clock } from "./domain/clock";
export { CallArea } from "./presentation/call-area";
export { CallButtons } from "./presentation/call-buttons";
export { CallMessage } from "./presentation/call-message";

/** Loads the page when its address is opened. */
export const loadCallsPage = async () => ({
  Component: (await import("./presentation/calls-page")).CallsPage,
});
