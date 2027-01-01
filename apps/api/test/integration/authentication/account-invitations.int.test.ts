import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AccountInvitationService } from "@/contexts/authentication/features/registration/application/account-invitation.service.js";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { startApp, type TestApp } from "../../support/app.js";
import type { Person } from "../../support/people.js";
import { auditOf, links, newAddress } from "../../support/sign-up.js";

/** Background work takes its time on a busy computer. */
const SOON = { timeout: 10_000 };

const PATH = "/v1/operations/account-invitations";

interface Invitation {
  id: string;
  status: string;
  link: string;
}

let test: TestApp;
let pool: Pool;
let admin: Person;
beforeAll(async () => {
  test = await startApp();
  pool = test.app.get<Pool>(AUTH_POOL);
  admin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());

const invite = async (email = newAddress()) => {
  const answer = await admin.post(PATH, { email }).expect(201);
  return answer.body as Invitation;
};
const statuses = async (email: string) => {
  const { rows } = await pool.query<{ open: boolean }>(
    "select revoked_at is null as open from authentication.account_invitations where email = $1",
    [email],
  );
  return rows.map((row) => row.open);
};

describe("an account invitation", () => {
  it("is emailed, and only a hash of its token is kept", async () => {
    const email = newAddress();

    const made = await invite(email);

    expect(await links(test, email, 1)).toEqual([made.link]);
    expect(made.link).toMatch(
      /^http:\/\/web\.test\/sign-up\?invite=[A-Za-z0-9]{40}$/,
    );
    const token = new URL(made.link).searchParams.get("invite") ?? "";
    const { rows } = await pool.query<{ row: string }>(
      "select row_to_json(i)::text as row from authentication.account_invitations i where id = $1",
      [made.id],
    );
    expect(rows[0]?.row).not.toContain(token);
    await vi.waitFor(async () => {
      const jobs = await pool.query("select 1 from outbox where subject = $1", [
        made.id,
      ]);
      expect(jobs.rows).toEqual([]);
    }, SOON);
  });

  it("is written to the audit log, without the address and the link", async () => {
    const made = await invite();

    await admin.post(`${PATH}/${made.id}/revoke`).expect(200);

    const entries = await auditOf(pool, made.id);
    expect(entries.map((entry) => entry.action)).toEqual([
      "account-invitation.created",
      "account-invitation.revoked",
    ]);
    expect(entries[0]).toMatchObject({
      actor_type: "USER",
      actor_id: admin.id,
      organization_id: null,
    });
    expect(JSON.stringify(entries)).not.toMatch(/@|invite=/);
  });

  it("leaves one open one when the same address is invited twice at once", async () => {
    const email = newAddress();

    await Promise.all([invite(email), invite(email), invite(email)]);

    expect((await statuses(email)).filter(Boolean)).toHaveLength(1);
  });

  it("answers a repeated key without a second invitation", async () => {
    const [email, key] = [newAddress(), randomUUID()];
    const send = () => admin.post(PATH, { email }).set("Idempotency-Key", key);

    await send().expect(201);
    const again = await send();

    expect(again.body).toMatchObject({ code: "IDEMPOTENCY_KEY_REUSED" });
    expect(await statuses(email)).toHaveLength(1);
  });

  it("is revoked once when two revoke it at once", async () => {
    const { id } = await invite();

    const answers = await Promise.all([
      admin.post(`${PATH}/${id}/revoke`),
      admin.post(`${PATH}/${id}/revoke`),
    ]);

    const statuses = answers.map(({ status }) => status);
    expect(statuses.toSorted((a, b) => a - b)).toEqual([200, 409]);
  });

  it("is only for super admins, not for the owner of an organization", async () => {
    const owner = await test.people.member("owner");

    await owner.get(PATH).expect(403);
    await owner.post(PATH, { email: newAddress() }).expect(403);
    await owner.post(`${PATH}/${randomUUID()}/revoke`).expect(403);
  });
});

describe("the invitations that ended", () => {
  it("are deleted by a job 30 days later, whatever their end was", async () => {
    const ended = async (column: string, days: number) => {
      const { id } = await invite();
      await pool.query(
        `update authentication.account_invitations set ${column} = now() - make_interval(days => $2) where id = $1`,
        [id, days],
      );
      return id;
    };
    const old = [
      await ended("expires_at", 31),
      await ended("revoked_at", 31),
      await ended("accepted_at", 31),
    ];
    const kept = [await ended("expires_at", 29), (await invite()).id];

    await test.app
      .get(AccountInvitationService, { strict: false })
      .deleteOld(new Date());

    const { rows } = await pool.query<{ id: string }>(
      "select id from authentication.account_invitations where id = any($1) order by id",
      [[...old, ...kept]],
    );
    expect(rows.map(({ id }) => id)).toEqual(kept);
  });
});
