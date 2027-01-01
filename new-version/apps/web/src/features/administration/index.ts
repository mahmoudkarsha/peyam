/** Loads the page when its address is opened. */
export const loadAdministrationPage = async () => ({
  Component: (await import("./presentation/administration-page"))
    .AdministrationPage,
});
