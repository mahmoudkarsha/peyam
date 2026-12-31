/** What an answer says that a test looks at. */
export interface Answer {
  readonly status: number;
  readonly body: unknown;
}

/** The status and the code of a problem, or only the status when there is none. */
export function outcomeOf({ status, body }: Answer): string {
  const code = (body as { code?: string } | null)?.code;
  return code === undefined ? String(status) : `${String(status)} ${code}`;
}
