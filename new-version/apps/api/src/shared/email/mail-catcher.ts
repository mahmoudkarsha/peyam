import type { MailServer } from "./mail-server.js";

/** The mail catcher of a developer's computer. `validateEnv` has checked the address, and refuses it on a server. */
export function mailCatcherAt(
  address: string | undefined,
): MailServer | undefined {
  if (address === undefined) return undefined;
  const [host = "", port] = address.split(":");
  return {
    host,
    port: Number(port),
    sender: "no-reply@example.test",
    isFromConsole: false,
  };
}
