export { useSwitchOrganization } from "./data/organization-queries";
export { AppMenu } from "./presentation/app-menu";
export {
  RequireNoOrganization,
  RequireOrganization,
} from "./presentation/require-organization";

/** Loads the page when its address is opened. */
export const loadNoOrganizationPage = async () => ({
  Component: (await import("./presentation/no-organization-page"))
    .NoOrganizationPage,
});
