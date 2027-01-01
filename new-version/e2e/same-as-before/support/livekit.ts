// Posts an event as LiveKit posts it: signed with the key that LiveKit and the API share. The same for both versions.
import { createHash, createHmac, randomUUID } from "node:crypto";

const part = (value: object): string =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

function signature(body: string, key: string, secret: string): string {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: key,
    nbf: now - 10,
    exp: now + 600,
    sha256: createHash("sha256").update(body).digest("base64"),
  };
  const unsigned = `${part({ alg: "HS256", typ: "JWT" })}.${part(claims)}`;
  return `${unsigned}.${createHmac("sha256", secret).update(unsigned).digest("base64url")}`;
}

/** An event with an ID of its own, as text. */
export function eventBody(event: Record<string, unknown>): string {
  const createdAt = String(Math.floor(Date.now() / 1000));
  return JSON.stringify({ id: `EV_${randomUUID()}`, createdAt, ...event });
}

/** Posts an event as the media server does, signed with its key. */
export function postEvent(
  url: string,
  body: string,
  key: string,
  secret: string,
): Promise<Response> {
  const headers = {
    "content-type": "application/webhook+json",
    authorization: signature(body, key, secret),
  };
  return fetch(url, { method: "POST", headers, body });
}

/** What a LiveKit token says. It isn't checked: LiveKit does that. */
export function claimsOf(token: string): {
  sub: string;
  video: { room: string; roomJoin: boolean; canPublishSources?: string[] };
} {
  const [, claims = ""] = token.split(".");
  return JSON.parse(
    Buffer.from(claims, "base64url").toString("utf8"),
  ) as ReturnType<typeof claimsOf>;
}
