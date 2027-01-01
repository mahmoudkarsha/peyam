/** Loads the page when its address is opened. */
export const loadUsersPage = async () => ({
  Component: (await import("./presentation/users-page")).UsersPage,
});
