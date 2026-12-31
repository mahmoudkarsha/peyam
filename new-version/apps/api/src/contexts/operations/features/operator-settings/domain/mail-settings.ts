import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import { MailPasswordRequiredError } from "./operator-settings.errors.js";

/** What happens to the password with a change. The audit log says only this about it. */
export type SecretChange = "set" | "removed" | "unchanged";

/** A mail server, without its password. */
export interface MailSettings {
  readonly host: string;
  readonly port: number;
  /** Missing for a server without a login. */
  readonly username?: string | undefined;
  readonly sender: string;
}

/** What a super admin types in. */
export interface MailOrder extends MailSettings {
  /** Left out to keep the stored one. */
  readonly password?: string | undefined;
}

/** What is stored in the console. */
export interface StoredMailSettings extends MailSettings {
  readonly updatedAt: Date;
}

/** `hello@example.com` or `Example Chat <hello@example.com>`. The name has no sign that would begin another address or header. */
const SENDER = /^(?:[^\p{Cc}<>"(),:;@[\\\]]+ <([^<>]+)>|([^<>]+))$/u;

/** Strict enough for a typing error, and for nothing that would begin another address. */
const ADDRESS = /^[^\s\p{Cc}<>"(),:;@[\\\]]+@[a-z\d-]+(?:\.[a-z\d-]+)+$/iu;

/**
 * The same with a host that can be compared.
 *
 * @throws ValidationFailedError for a sender that is no address, and for a password without a username.
 */
export function checkedOrder(order: MailOrder): MailOrder {
  if (addressOf(order.sender) === undefined)
    throw new ValidationFailedError([
      { field: "sender", code: "WRONG_FORMAT" },
    ]);
  if (order.password !== undefined && order.username === undefined)
    throw new ValidationFailedError([{ field: "username", code: "REQUIRED" }]);
  return { ...order, host: order.host.toLowerCase() };
}

/**
 * What to do with the password. The stored one goes only to the server and the account that it was entered for: otherwise whoever gets
 * into the console could have it sent to a server of their own.
 *
 * @throws MailPasswordRequiredError when it has to be entered.
 */
export function passwordChange(
  { host, port, username, password }: MailOrder,
  stored: StoredMailSettings | undefined,
): SecretChange {
  if (password !== undefined) return "set";
  if (username === undefined)
    return stored?.username === undefined ? "unchanged" : "removed";
  const isSame =
    stored?.host === host &&
    stored.port === port &&
    stored.username === username;
  if (!isSame) throw new MailPasswordRequiredError();
  return "unchanged";
}

/** For the audit log, which holds no addresses. */
export function senderDomain(sender: string): string {
  return addressOf(sender)?.split("@").at(-1) ?? "unknown";
}

function addressOf(sender: string): string | undefined {
  const [, inBrackets, alone] = SENDER.exec(sender) ?? [];
  const address = inBrackets ?? alone;
  return address !== undefined && ADDRESS.test(address) ? address : undefined;
}
