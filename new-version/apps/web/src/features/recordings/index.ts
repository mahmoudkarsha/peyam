/** Loads the page when its address is opened. */
export const loadRecordingsPage = async () => ({
  Component: (await import("./presentation/recordings-page")).RecordingsPage,
});
