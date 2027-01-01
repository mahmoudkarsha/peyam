export { RecordingNotice } from "./presentation/recording-notice";

/** Loads the page when its address is opened. */
export const loadOrganizationPage = async () => ({
  Component: (await import("./presentation/organization-page"))
    .OrganizationPage,
});
