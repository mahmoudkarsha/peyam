/** Loads the page when its address is opened. */
export const loadInvitationsPage = async () => ({
  Component: (await import("./presentation/invitations-page")).InvitationsPage,
});
