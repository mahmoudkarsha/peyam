import * as z from "zod";

/** What is set about calls and files. The upload size is typed in megabytes. */
export const callSettingsSchema = z.object({
  singleDevice: z.boolean(),
  maxUploadMegabytes: z.number().int().min(1).max(2048),
  callsEnabled: z.boolean(),
  videoEnabled: z.boolean(),
  groupCallsEnabled: z.boolean(),
  screenSharingEnabled: z.boolean(),
  maxCallParticipants: z.number().int().min(2).max(200),
});

/** The recording. Without a time, recordings are kept for ever. */
export const recordingSchema = z
  .object({
    recordingEnabled: z.boolean(),
    deletes: z.boolean(),
    retentionDays: z.number().int().min(1).max(3650).optional(),
  })
  .refine(
    ({ deletes, retentionDays }) => !deletes || retentionDays !== undefined,
    {
      path: ["retentionDays"],
      error: "REQUIRED",
    },
  );

/** Checked settings of calls and files. */
export type CallSettingsValues = z.output<typeof callSettingsSchema>;
/** Checked settings of the recording. */
export type RecordingValues = z.output<typeof recordingSchema>;
