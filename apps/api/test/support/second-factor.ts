import { createHmac } from "node:crypto";
import type { TestApp } from "./app.js";
import type { Person } from "./people.js";
import { WEB, type Requests } from "./requests.js";
import { LOGIN_PASSWORD as PASSWORD } from "./test-password.js";

/** Switches the second factor on, and returns the app on their phone: it tells the code of the moment. */
export async function addSecondFactor(person: Requests): Promise<() => string> {
  const enabled = await person
    .post("/api/auth/two-factor/enable", { password: PASSWORD })
    .expect(200);
  const { totpURI } = enabled.body as { totpURI: string };
  const secret = new URL(totpURI).searchParams.get("secret") ?? "";
  const code = codeNow(secret);
  await person.post("/api/auth/two-factor/verify-totp", { code }).expect(200);
  return () => codeNow(secret);
}

/** Logs somebody in with both: switching the second factor on ends the session that did it. */
export async function logInWithBoth(
  { stranger }: Pick<TestApp, "stranger">,
  { email }: Pick<Person, "email">,
  code: () => string,
): Promise<Requests & { session: string }> {
  const first = await stranger({ Origin: WEB })
    .post("/api/auth/sign-in/email", { email, password: PASSWORD })
    .expect(200);
  const second = await stranger({ Origin: WEB, Cookie: cookiesOf(first) })
    .post("/api/auth/two-factor/verify-totp", { code: code() })
    .expect(200);
  const Cookie = cookiesOf(second);
  const session = /session_token=([^;]+)/.exec(Cookie)?.[1] ?? "";
  return { session, ...stranger({ Origin: WEB, Cookie }) };
}

function cookiesOf(answer: {
  get: (name: "Set-Cookie") => string[] | undefined;
}) {
  return (answer.get("Set-Cookie") ?? [])
    .map((line) => line.split(";", 1)[0])
    .join("; ");
}

/** What an app on a phone shows (RFC 6238). */
export function codeNow(secret: string): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac("sha1", fromBase32(secret)).update(counter).digest();
  const start = (hash.at(-1) ?? 0) & 15;
  const number = hash.readUInt32BE(start) & 0x7f_ff_ff_ff;
  return String(number % 1_000_000).padStart(6, "0");
}

function fromBase32(text: string): Buffer {
  const bits = text
    .split("")
    .map((letter) =>
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
        .indexOf(letter)
        .toString(2)
        .padStart(5, "0"),
    )
    .join("");
  const bytes = bits.match(/.{8}/g) ?? [];
  return Buffer.from(bytes.map((byte) => Number.parseInt(byte, 2)));
}
