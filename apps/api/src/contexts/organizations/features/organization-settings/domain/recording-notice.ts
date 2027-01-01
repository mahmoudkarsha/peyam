/** What somebody has to be told about recording. */
export type NoticeStatus = "NONE" | "PENDING" | "CONFIRMED";

/** The last time that recording was switched on or off. */
export interface RecordingSwitch {
  readonly recordingEnabled: boolean;
  /** Missing when it never was. */
  readonly changedAt?: Date | undefined;
}

/** What is known about the person who is to be told. */
export interface NoticeReader {
  readonly joinedAt: Date;
  /** The newest change that they confirmed. */
  readonly confirmedAt?: Date | undefined;
}

/** The notice for one person. */
export interface RecordingNotice {
  readonly status: NoticeStatus;
  readonly recordingEnabled: boolean;
  /** Missing with `NONE`. */
  readonly changedAt?: Date | undefined;
}

/**
 * Everybody is told of every change. Whoever joins while calls are recorded is told too, and whoever joined after it was switched off was
 * never recorded, so there is nothing to say.
 */
export function noticeFor(
  { recordingEnabled, changedAt }: RecordingSwitch,
  { joinedAt, confirmedAt }: NoticeReader,
): RecordingNotice {
  if (changedAt === undefined) return { status: "NONE", recordingEnabled };
  if (confirmedAt !== undefined && confirmedAt >= changedAt)
    return { status: "CONFIRMED", recordingEnabled, changedAt };
  if (!recordingEnabled && joinedAt > changedAt)
    return { status: "NONE", recordingEnabled };
  return { status: "PENDING", recordingEnabled, changedAt };
}

/** Whether somebody can have read a notice of this time: a change that hasn't happened yet can't be confirmed. */
export function canConfirm(
  { changedAt }: RecordingSwitch,
  confirmed: Date,
): boolean {
  return changedAt !== undefined && confirmed <= changedAt;
}
