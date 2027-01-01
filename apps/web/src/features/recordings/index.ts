/** Loads the layout when its address is opened. */
export const loadRecordingsLayout = async () => ({
  Component: (await import("./presentation/recordings-layout"))
    .RecordingsLayout,
});
/** Loads the page when its address is opened. */
export const loadRecordingsPage = async () => ({
  Component: (await import("./presentation/recordings-page")).RecordingsPage,
});
/** Loads the page when its address is opened. */
export const loadRecordingAccessesPage = async () => ({
  Component: (await import("./presentation/recording-accesses-page"))
    .RecordingAccessesPage,
});
