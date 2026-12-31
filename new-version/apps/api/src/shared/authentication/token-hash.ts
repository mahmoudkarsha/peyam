import { createHash } from "node:crypto";

/** What is kept of the secret in a link. It has more random bits than anybody can try, so a plain hash is enough to look it up. */
export function hashOfToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
