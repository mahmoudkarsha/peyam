export { OtherOwnersNotice } from "./presentation/other-owners-notice";

/** Loads the tabs around the pages of the administration. */
export const loadAdministrationLayout = async () => ({
  Component: (await import("./presentation/administration-layout"))
    .AdministrationLayout,
});
/** Loads the page when its address is opened. */
export const loadOverviewPage = async () => ({
  Component: (await import("./presentation/overview-page")).OverviewPage,
});
/** Loads the page when its address is opened. */
export const loadMembersPage = async () => ({
  Component: (await import("./presentation/members-page")).MembersPage,
});
/** Loads the page when its address is opened. */
export const loadInvitationsPage = async () => ({
  Component: (await import("./presentation/invitations-page")).InvitationsPage,
});
/** Loads the page when its address is opened. */
export const loadSettingsPage = async () => ({
  Component: (await import("./presentation/settings-page")).SettingsPage,
});
/** Loads the page when its address is opened. */
export const loadAuditLogPage = async () => ({
  Component: (await import("./presentation/audit-log-page")).AuditLogPage,
});
