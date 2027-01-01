/** Loads the page when its address is opened. */
export const loadSettingsPage = async () => ({
  Component: (await import("./presentation/settings-page")).SettingsPage,
});
