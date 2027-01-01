/** A link to the sound or picture of a recording. It lives five minutes, in memory only. */
export interface RecordingLink {
  url: string;
  expiresAt: string;
}

/** Whether a player that stopped needs a new link, and not that the file is broken. */
export function isExpired(
  { expiresAt }: RecordingLink,
  now = Date.now(),
): boolean {
  return Date.parse(expiresAt) <= now;
}
