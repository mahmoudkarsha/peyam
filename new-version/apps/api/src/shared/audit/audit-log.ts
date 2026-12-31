/** A value of one field: short and flat, so that no whole row or request body fits in. */
type Detail =
  string | number | boolean | null | undefined | readonly (string | number)[];

/** Names of fields that hold what must never be in an entry. */
type NeverWritten =
  | "authorization"
  | "content"
  | "cookie"
  | "data"
  | "email"
  | "headers"
  | "input"
  | "instructions"
  | "key"
  | "link"
  | "output"
  | "password"
  | "prompt"
  | "secret"
  | "temporaryPassword"
  | "text"
  | "token"
  | "url"
  | "value";

/**
 * What was changed, for `metadata` and `before`. It is kept without end and shown to people, so it holds only IDs, names of
 * things that people gave them (a file, a slug), names of changed fields, numbers, switches and roles. Never a secret, a
 * password, a key or its hash, a link, an email address (the ID says who), or what somebody wrote or uploaded.
 *
 * Build it field by field. Never spread a request body or a row into it.
 */
export type AuditDetails = Readonly<Record<string, Detail>> & {
  readonly [name in NeverWritten]?: never;
};

/** Who did it, when the request can't say. */
export interface AuditActor {
  readonly type: "USER" | "SYSTEM";
  /** The ID of the account or key, or the name of the job or script. */
  readonly id?: string;
}

/** One change. */
export interface AuditEntry {
  /** `<thing>.<what happened>`, in the past tense and kebab-case: `member.role-changed`. */
  readonly action: `${string}.${string}`;
  /** What was changed: its kind in kebab-case, and its ID. */
  readonly target?: { readonly type: string; readonly id: string };
  /** What it is now. */
  readonly metadata?: AuditDetails;
  /** What it was before. */
  readonly before?: AuditDetails;
  /**
   * Only for work that no logged-in person or key asked for: a job (`SYSTEM`), or a path of the login library (the account
   * of its session). In a request of a person or a key, that one is written and this is ignored.
   */
  readonly actor?: AuditActor;
}

/** The record of who changed what (OPS-05). */
export abstract class AuditLog {
  /**
   * Writes the entry in the transaction that is open, so that there is both the change and its entry, or neither. The entry
   * belongs to the organization of that transaction (`runFor`), or to the platform (`run`), where only super admins see it.
   * Who did it, from which address and whether in the operations console comes from the request.
   *
   * @throws Error when no transaction is open, or when neither the request nor `actor` says who did it.
   */
  abstract record(entry: AuditEntry): Promise<void>;
}
