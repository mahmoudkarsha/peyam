import { createSign } from "node:crypto";
import type { FirebaseAccount } from "@/shared/push-keys/firebase-account.js";

const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
/** Google takes an hour at most. */
const LIVES_SECONDS = 3600;
/** A new one is asked for a little before the old one ends. */
const EARLY_MS = 5 * 60_000;

const encoded = (value: object): string =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

/** What the service account signs, to get a token for it (RFC 7523). */
export function assertionOf(
  { clientEmail, privateKey, tokenUrl }: FirebaseAccount,
  now: Date,
): string {
  const issuedAt = Math.floor(now.getTime() / 1000);
  const claims = {
    iss: clientEmail,
    scope: SCOPE,
    aud: tokenUrl,
    iat: issuedAt,
    exp: issuedAt + LIVES_SECONDS,
  };
  const unsigned = `${encoded({ alg: "RS256", typ: "JWT" })}.${encoded(claims)}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(privateKey);
  return `${unsigned}.${signature.toString("base64url")}`;
}

/** Google didn't give a token. The message names only the status. */
export class AccessTokenError extends Error {
  constructor(readonly status: number) {
    super(`No token from Google: status ${String(status)}`);
    this.name = "AccessTokenError";
  }
}

/** The token with which Firebase knows this server. It is asked for once an hour, however many notifications wait for it. */
export class AccessToken {
  private current: { text: Promise<string>; until: number } | undefined;

  constructor(
    private readonly account: FirebaseAccount,
    private readonly timeoutMs: number,
  ) {}

  /** @throws AccessTokenError, or the error of `fetch`. */
  async get(now = new Date()): Promise<string> {
    if (this.current !== undefined && this.current.until > now.getTime())
      return this.current.text;
    const asked = this.ask(now);
    this.current = {
      text: asked,
      until: now.getTime() + LIVES_SECONDS * 1000 - EARLY_MS,
    };
    try {
      return await asked;
    } catch (error) {
      this.forget();
      throw error;
    }
  }

  /** Firebase no longer takes it. */
  forget(): void {
    this.current = undefined;
  }

  private async ask(now: Date): Promise<string> {
    const response = await fetch(this.account.tokenUrl, {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: assertionOf(this.account, now),
      }),
      redirect: "error",
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new AccessTokenError(response.status);
    }
    const { access_token: token } = (await response.json()) as {
      access_token?: unknown;
    };
    if (typeof token !== "string") throw new AccessTokenError(response.status);
    return token;
  }
}
