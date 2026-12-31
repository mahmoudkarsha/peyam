/** Why a mail server didn't take an email, in words of our own. */
export type MailProblem =
  | "HOST_NOT_FOUND"
  | "HOST_NOT_ALLOWED"
  | "NO_CONNECTION"
  | "TIMEOUT"
  | "NO_ENCRYPTION"
  | "LOGIN_REFUSED"
  | "SENDER_REFUSED"
  | "REFUSED";

/** An error of nodemailer. Its message has the raw answer of the server, so nobody reads that. */
export interface NodemailerError {
  readonly code?: string;
  /** The code of the system, when `code` is one of nodemailer. */
  readonly originalCode?: string;
  readonly command?: string;
  readonly responseCode?: number;
}

const PROBLEMS: Readonly<Partial<Record<string, MailProblem>>> = {
  EDNS: "HOST_NOT_FOUND",
  ECONNECTION: "NO_CONNECTION",
  ESOCKET: "NO_CONNECTION",
  ETIMEDOUT: "TIMEOUT",
  ETLS: "NO_ENCRYPTION",
  EAUTH: "LOGIN_REFUSED",
  ENOAUTH: "LOGIN_REFUSED",
};

/** What Node calls a certificate that doesn't count, or an answer without encryption. */
const BAD_ENCRYPTION = /CERT|SIGNED|ISSUER|TLS|SSL|^EPROTO$/;

/** Says it in our words. */
export function problemOf({
  code = "",
  originalCode = "",
  command,
}: NodemailerError): MailProblem {
  if (BAD_ENCRYPTION.test(originalCode)) return "NO_ENCRYPTION";
  if (code === "EENVELOPE" && command === "MAIL FROM") return "SENDER_REFUSED";
  return PROBLEMS[code] ?? "REFUSED";
}
