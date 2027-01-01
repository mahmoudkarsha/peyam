/** Loads the page when its address is opened. */
export const loadAuditLogPage = async () => ({
  Component: (await import("./presentation/audit-log-page")).AuditLogPage,
});
