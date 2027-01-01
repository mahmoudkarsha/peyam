import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { expect, vi } from "vitest";
import type { TestApp } from "./app.js";
import { WEB, type Requests } from "./requests.js";

export const newAddress = () => `${randomUUID()}@example.test`;

/** A browser: it keeps the cookies that it gets. */
export class Browser {
  private readonly cookies = new Map<string, string>();

  constructor(
    private readonly test: TestApp,
    private readonly origin: string = WEB,
  ) {}

  send(headers: Readonly<Record<string, string>> = {}): Requests {
    const Cookie = [...this.cookies].map((pair) => pair.join("=")).join("; ");
    return this.test.stranger({ Origin: this.origin, Cookie, ...headers });
  }

  keep(answer: { get: (name: "Set-Cookie") => string[] | undefined }): void {
    for (const line of answer.get("Set-Cookie") ?? []) {
      const [pair = ""] = line.split(";", 1);
      const at = pair.indexOf("=");
      this.cookies.set(pair.slice(0, at), pair.slice(at + 1));
    }
  }

  async signUp(
    email: string,
    password: string,
    extra: { callbackURL?: string; token?: string; locale?: string } = {},
  ) {
    const headers: Record<string, string> =
      extra.token === undefined ? {} : { "x-invite-token": extra.token };
    const answer = await this.send(headers).post("/api/auth/sign-up/email", {
      email,
      password,
      name: "Somebody",
      ...(extra.locale === undefined ? {} : { locale: extra.locale }),
      callbackURL: extra.callbackURL ?? `${this.origin}/onboarding?step=1`,
    });
    this.keep(answer);
    return answer;
  }

  async signIn(email: string, password: string) {
    const answer = await this.send().post("/api/auth/sign-in/email", {
      email,
      password,
    });
    this.keep(answer);
    return answer;
  }

  /** Opens the link of an email, and returns where it leads. */
  async open(link: string): Promise<URL> {
    const { pathname, search } = new URL(link);
    const answer = await this.send().get(pathname + search);
    this.keep(answer);
    expect(answer.status, JSON.stringify(answer.body)).toBe(302);
    return new URL(answer.get("Location") ?? "", WEB);
  }

  /** Sets a password with the token of the page that the browser was sent to. */
  async choosePassword(page: URL, newPassword: string) {
    return this.send().post("/api/auth/reset-password", {
      token: page.searchParams.get("token"),
      newPassword,
    });
  }
}

/** The links in the emails to this address, once there are this many. */
export async function links(
  test: TestApp,
  to: string,
  count: number,
): Promise<string[]> {
  return vi.waitUntil(
    () => {
      const found = test.emails.sent.filter((email) => email.to === to);
      return found.length >= count
        ? found.map(({ text }) => /https?:\/\/\S+/.exec(text)?.[0] ?? "")
        : undefined;
    },
    { timeout: 10_000, interval: 50 },
  );
}

export async function userRow(pool: Pool, email: string) {
  const { rows } = await pool.query<{
    id: string;
    name: string;
    verified: boolean;
  }>(
    "select id, name, email_verified as verified from users where email = $1",
    [email],
  );
  return rows[0];
}

/** Every audit entry about something, of any organization. */
export async function auditOf(pool: Pool, aboutId: string) {
  const client = await pool.connect();
  try {
    await client.query("set app.reads_whole_audit_log = 'on'");
    const { rows } = await client.query<{
      action: string;
      actor_type: string;
      actor_id: string;
      organization_id: string | null;
      after: unknown;
    }>(
      "select action, actor_type, actor_id, organization_id, after from audit_log where about_id = $1 order by id",
      [aboutId],
    );
    await client.query("reset app.reads_whole_audit_log");
    return rows;
  } finally {
    client.release();
  }
}

/**
 * How long each takes at its fastest of a few tries, one after the other. What a busy computer adds is gone then, and what an address
 * costs more than another stays.
 */
export async function fastest(
  tries: number,
  each: readonly (() => Promise<unknown>)[],
): Promise<number[]> {
  const best = each.map(() => Number.POSITIVE_INFINITY);
  for (let round = 0; round < tries; round += 1)
    for (const [index, run] of each.entries()) {
      const start = Date.now();
      // oxlint-disable-next-line no-await-in-loop -- together they would slow each other down
      await run();
      best[index] = Math.min(best[index] ?? 0, Date.now() - start);
    }
  return best;
}

/** The link for a new password that a mailbox gets, `count` says which one, from 1. Other emails may come in between. */
export async function resetLink(
  test: TestApp,
  to: string,
  count = 1,
): Promise<string> {
  return vi.waitUntil(
    async () => {
      const all = await links(test, to, count);
      return all.filter((one) => one.includes("reset-password"))[count - 1];
    },
    { timeout: 10_000, interval: 50 },
  );
}
