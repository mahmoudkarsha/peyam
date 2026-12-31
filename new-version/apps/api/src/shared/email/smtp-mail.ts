import { isIP } from "node:net";
import { createTransport } from "nodemailer";
import { HttpCallError } from "@/shared/http-calls/http-call-error.js";
import {
  type FindAddresses,
  publicAddresses,
} from "@/shared/http-calls/host-lookup.js";
import { isBlockedAddress } from "@/shared/http-calls/blocked-addresses.js";
import { type Email, EmailError } from "./email-sender.js";
import { type NodemailerError, problemOf } from "./mail-problem.js";
import type { MailServer } from "./mail-server.js";

/** Sends emails over SMTP, with whatever server it is given. */
export class SmtpMail {
  /**
   * @param allowsPrivateNetwork - Only for a developer's computer and tests: a server from the console may be there too, and
   * needs encryption only when it has a login.
   */
  constructor(
    private readonly allowsPrivateNetwork: boolean,
    private readonly find: FindAddresses = publicAddresses,
  ) {}

  /** @throws EmailError when the server refuses it, doesn't answer, or isn't one that we may connect to. */
  async send(server: MailServer, email: Email): Promise<void> {
    const mustCheck = server.isFromConsole && !this.allowsPrivateNetwork;
    const address = mustCheck
      ? await this.publicAddressOf(server.host)
      : server.host;
    const transport = createTransport(
      {
        host: address,
        port: server.port,
        secure: server.port === 465,
        // Without requireTLS, nodemailer sends the password readable when the server offers no encryption.
        requireTLS: mustCheck || server.user !== undefined,
        ...loginOf(server),
        // The connection goes to the address that was checked, and the certificate still has to be the one of the name.
        ...(address !== server.host && { tls: { servername: server.host } }),
        connectionTimeout: 5000,
        greetingTimeout: 5000,
        socketTimeout: 10_000,
        // An email is made of texts, never of a file or a page that its data names.
        disableFileAccess: true,
        disableUrlAccess: true,
      },
      { from: server.sender },
    );
    try {
      await transport.sendMail({ ...email });
    } catch (error) {
      // Not the error itself: the server's answer often has the address in it (OBS-LOG-06a).
      const failed = error as NodemailerError;
      throw new EmailError(
        failed.code ?? "UNKNOWN",
        failed.responseCode,
        problemOf(failed),
      );
    } finally {
      transport.close();
    }
  }

  /**
   * An address of this host that the app may connect to.
   *
   * @throws EmailError when it has none, or one that isn't public.
   */
  async publicAddressOf(host: string): Promise<string> {
    if (isIP(host) !== 0) {
      if (isBlockedAddress(host)) throw notAllowed();
      return host;
    }
    try {
      const [first] = await this.find(host);
      if (first !== undefined) return first.address;
    } catch (error) {
      const problem = error instanceof HttpCallError ? error.problem : "";
      if (problem === "URL_NOT_ALLOWED") throw notAllowed();
      if (problem === "TIMEOUT")
        throw new EmailError("ETIMEDOUT", undefined, "TIMEOUT");
    }
    throw new EmailError("EDNS", undefined, "HOST_NOT_FOUND");
  }

  /** Whether a server from the console may be this one. The same check runs again before each email. */
  async check(host: string): Promise<void> {
    if (!this.allowsPrivateNetwork) await this.publicAddressOf(host);
  }
}

function loginOf({ user, password = "" }: MailServer) {
  return user === undefined ? {} : { auth: { user, pass: password } };
}

function notAllowed(): EmailError {
  return new EmailError("HOST_NOT_ALLOWED", undefined, "HOST_NOT_ALLOWED");
}
