export { OrganizationAccess } from "./presentation/organization-access";

/** Loads the page when its address is opened. */
export const loadOrganizationsPage = async () => ({
  Component: (await import("./presentation/organizations-page"))
    .OrganizationsPage,
});
/** Loads the page when its address is opened. */
export const loadOrganizationPage = async () => ({
  Component: (await import("./presentation/organization-page"))
    .OrganizationPage,
});
