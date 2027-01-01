/** Loads the page when its address is opened. */
export const loadMailPage = async () => ({
  Component: (await import("./presentation/mail-page")).MailPage,
});
