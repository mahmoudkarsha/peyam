import { Injectable } from "@nestjs/common";
import { APIError, createEmailVerificationToken } from "better-auth/api";
import { parseCookies } from "better-auth/cookies";
import { LoginLibrary } from "./login-library.js";
import { inLibraryTerms } from "./in-library-terms.js";
import { OutboxLoginMail } from "./login-mail.js";
import type { Redirect } from "./login-paths.js";

/** A link that confirms an address, opened for an account that isn't confirmed yet. Its signature was checked. */
export interface ConfirmationLink {
  readonly userId: string;
  /** When the link was made, to the second. */
  readonly issuedAt: Date;
  /** A cookie of the browser that opened it. */
  readonly cookie: (name: string) => string | null;
  /** Where the link leads afterwards. Only our own pages get through. */
  readonly callbackUrl: string | undefined;
}

/** Confirms by returning nothing, or sends the browser elsewhere and leaves the account unconfirmed. */
export type CheckConfirmation = (
  link: ConfirmationLink,
) => Promise<Redirect | undefined>;

/**
 * Lets a feature decide whether a link may confirm an address. The link alone proves only the mailbox, and not who chose the password
 * (AUTHN-02b: the feature gets plain values). Without the feature, every link confirms.
 */
@Injectable()
export class AddressProofs {
  private checkOf: CheckConfirmation | undefined;

  /** Called once, in `onModuleInit` of the feature. */
  checkWith(check: CheckConfirmation): void {
    this.checkOf = check;
  }

  /** For the hook of the library. @throws APIError `FOUND` when the browser is sent elsewhere. */
  async beforeConfirmation(
    userId: string,
    request: Request | undefined,
  ): Promise<void> {
    const check = this.checkOf;
    if (check === undefined || request === undefined) return;
    const query = new URL(request.url).searchParams;
    const cookies = parseCookies(request.headers.get("cookie") ?? "");
    const redirect = await inLibraryTerms(async () =>
      check({
        userId,
        issuedAt: issuedAt(query.get("token") ?? ""),
        cookie: (name) => cookies.get(name) ?? null,
        callbackUrl: query.get("callbackURL") ?? undefined,
      }),
    );
    if (redirect !== undefined)
      throw new APIError("FOUND", undefined, { location: redirect.redirectTo });
  }
}

/** What a feature needs of the library to sign somebody up again who never confirmed their address. */
@Injectable()
export class AddressLinks {
  constructor(
    private readonly library: LoginLibrary,
    private readonly mail: OutboxLoginMail,
  ) {}

  /** As the library stores passwords. */
  async hashPassword(password: string): Promise<string> {
    const context = await this.library.auth.$context;
    return context.password.hash(password);
  }

  /** Emails a new link that confirms this address. */
  async sendConfirmation(
    { id, email }: { id: string; email: string },
    callbackUrl: string,
  ): Promise<void> {
    const { secret, baseURL } = await this.library.auth.$context;
    const token = await createEmailVerificationToken(
      secret,
      email,
      undefined,
      undefined,
      { userId: id },
    );
    const query = new URLSearchParams({ token, callbackURL: callbackUrl });
    this.mail.confirmAddress(id, `${baseURL}/verify-email?${query.toString()}`);
  }
}

/** The library has checked the token by now, so its content can be read as it is. */
function issuedAt(token: string): Date {
  const payload = Buffer.from(token.split(".")[1] ?? "", "base64url");
  const { iat } = JSON.parse(payload.toString("utf8") || "{}") as {
    iat?: number;
  };
  return new Date((iat ?? 0) * 1000);
}
