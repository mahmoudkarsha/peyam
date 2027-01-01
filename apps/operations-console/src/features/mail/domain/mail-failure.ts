const REASONS = [
  "HOST_NOT_FOUND",
  "NO_CONNECTION",
  "TIMEOUT",
  "NO_ENCRYPTION",
  "LOGIN_REFUSED",
  "SENDER_REFUSED",
  "REFUSED",
] as const;

/** Why a mail server didn't take the test email. */
export type MailReason = (typeof REASONS)[number];

/** The reason in what the API sent about the refusal, when it names one that is known here. */
export function reasonIn(problem: unknown): MailReason | undefined {
  if (typeof problem !== "object" || problem === null) return undefined;
  const { reason } = problem as { reason?: unknown };
  return REASONS.find((known) => known === reason);
}
