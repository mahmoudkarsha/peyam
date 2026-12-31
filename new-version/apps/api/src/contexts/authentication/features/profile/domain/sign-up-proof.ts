import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/*
 * Anybody can sign up with an address that isn't theirs. The mailbox belongs to the owner, and the password to whoever signed up, so the
 * link in the email alone must not open the account. It does so only in the browser that signed up with the password that the account has
 * now. Everywhere else its reader chooses a new password first.
 */

/** The cookie in which the browser of a sign-up keeps its proof. */
export const PROOF_COOKIE = "sign_up";
/** Longer than a link lives, for whoever asks for a new one. */
export const PROOF_SECONDS = 86_400;

/** Bound to the hash of the password, so a new password makes it useless. */
export function proofOf(
  secret: string,
  userId: string,
  passwordHash: string,
): string {
  return createHmac("sha256", secret)
    .update(`sign-up:${userId}:${passwordHash}`)
    .digest("hex");
}

/** What a browser gets that proves nothing. It looks like a proof, or its form would say that the address has an account. */
export function emptyProof(): string {
  return randomBytes(32).toString("hex");
}

/** Compares in constant time. */
export function isProof(presented: string | null, proof: string): boolean {
  const [given, wanted] = [Buffer.from(presented ?? ""), Buffer.from(proof)];
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/** Whether a link was made before the password got its present value. A link knows its time only to the second. */
export function isOutdated(issuedAt: Date, passwordChangedAt: Date): boolean {
  return (
    issuedAt.getTime() < Math.floor(passwordChangedAt.getTime() / 1000) * 1000
  );
}

/** The page where the reader of a link chooses a password. It leads on to where the link would have led. */
export function passwordPage(
  webOrigin: string,
  target: string | undefined,
  token: string,
): string {
  const page = new URL("/reset-password", webOrigin);
  const back = URL.parse(target ?? "/", webOrigin);
  if (back?.origin === page.origin && back.pathname !== "/")
    page.searchParams.set("redirect", back.pathname + back.search);
  page.searchParams.set("token", token);
  page.searchParams.set("confirm", "1");
  return page.href;
}
