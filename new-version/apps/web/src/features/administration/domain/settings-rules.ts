const MIB = 1024 * 1024;

/** The API counts bytes, people type megabytes. */
export const toMegabytes = (bytes: number) => Math.round(bytes / MIB);
/** The bytes of so many megabytes. */
export const toBytes = (megabytes: number) => megabytes * MIB;

/** What is on now, or is asked for. `null`: recordings are kept for ever. */
export interface Recording {
  recordingEnabled: boolean;
  recordingRetentionDays: number | null;
}

/** What a change of the recording settings does that somebody has to be asked about first. */
export type RecordingRisk = "on" | "shorter" | undefined;

/**
 * Switching recording on records people, and a shorter time of keeping deletes recordings for good: both ask first.
 */
export function riskOf(now: Recording, next: Recording): RecordingRisk {
  const days = (value: number | null) => value ?? Number.POSITIVE_INFINITY;
  if (days(next.recordingRetentionDays) < days(now.recordingRetentionDays))
    return "shorter";
  return next.recordingEnabled && !now.recordingEnabled ? "on" : undefined;
}
