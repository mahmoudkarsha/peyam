import { randomUUID } from "node:crypto";
import { Redis } from "ioredis";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { startApp, type TestApp } from "../../../support/app.js";
import {
  ask,
  codeOf,
  entriesAbout,
} from "../../../support/operations/console.js";
import type { Member, Person } from "../../../support/people.js";

const ORGANIZATIONS = "/v1/operations/organizations";

let test: TestApp;
let admin: Person;
let owner: Member;
beforeAll(async () => {
  test = await startApp();
  admin = await test.people.superAdmin();
  owner = await test.people.member("owner");
});
afterAll(async () => test.app.close());

interface Listed {
  items: { id: string; name: string; suspendedAt?: string }[];
  nextCursor?: string;
}

const list = async (query: string) =>
  (await admin.get(`${ORGANIZATIONS}?${query}`).expect(200)).body as Listed;
const viewsOf = async (id: string) =>
  (await entriesAbout(id)).filter(
    ({ action }) => action === "organization.viewed",
  );

describe("looking at an organization", () => {
  it("shows its people and nothing that is in it", async () => {
    const { organizationId } = owner;

    const answer = await admin.get(`${ORGANIZATIONS}/${organizationId}`);

    expect(answer.body).toEqual({
      id: organizationId,
      customerId: expect.any(String) as string,
      name: "Acme",
      slug: `acme-${organizationId}`,
      createdAt: expect.any(String) as string,
      members: [
        {
          userId: owner.id,
          name: "Mia Test",
          email: owner.email,
          role: "OWNER",
          banned: false,
          createdAt: expect.any(String) as string,
        },
      ],
    });
  });

  it("is written down once an hour for each super admin", async () => {
    const { organizationId } = await test.people.member("owner");
    const address = `${ORGANIZATIONS}/${organizationId}`;
    const other = await test.people.superAdmin();

    await Promise.all([admin.get(address), admin.get(address)]);
    await admin.get(address).expect(200);
    await other.get(address).expect(200);

    expect((await viewsOf(organizationId)).map((e) => e.actor_id)).toEqual([
      admin.id,
      other.id,
    ]);
  });

  it("is written down every time while Redis is away", async () => {
    const { organizationId } = await test.people.member("owner");
    const address = `${ORGANIZATIONS}/${organizationId}`;
    const lost = vi
      .spyOn(Redis.prototype, "set")
      .mockRejectedValue(new Error("Redis is away"));

    await admin.get(address).expect(200);
    await admin.get(address).expect(200);
    lost.mockRestore();

    expect(await viewsOf(organizationId)).toHaveLength(2);
  });

  it("shows nothing when it can't be written down, and tries it again the next time", async () => {
    const { organizationId } = await test.people.member("owner");
    const address = `${ORGANIZATIONS}/${organizationId}`;
    const uow = test.app.get(UnitOfWork);
    const query = uow.query.bind(uow);
    const lost = vi
      .spyOn(uow, "query")
      .mockImplementation(async (sql, values) => {
        if (/insert into audit_log/i.test(sql))
          throw new Error("The database is away");
        return query(sql, values);
      });

    const refused = await admin.get(address);
    lost.mockRestore();
    await admin.get(address).expect(200);

    expect(refused.status).toBe(500);
    expect(JSON.stringify(refused.body)).not.toContain("members");
    expect(await viewsOf(organizationId)).toHaveLength(1);
  });
});

describe("renaming an organization", () => {
  const rename = async (id: string, name: unknown) =>
    admin.patch(`${ORGANIZATIONS}/${id}`, { name });
  const renamesOf = async (id: string) =>
    (await entriesAbout(id))
      .filter(({ action }) => action === "organization.renamed")
      .map(({ before, after }) => [before?.["name"], after?.["name"]]);

  it("shows its members the new name at their next request, and nobody else", async () => {
    const mia = await test.people.member("owner");
    const other = await test.people.member("owner");

    const answer = await rename(mia.organizationId, "  Yekîtî  ");

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({
      id: mia.organizationId,
      name: "Yekîtî",
      slug: `acme-${mia.organizationId}`,
      members: 1,
    });
    const nameFor = async ({ get }: Member) => {
      const answer = await get("/v1/me").expect(200);
      const me = answer.body as { organizations: { name: string }[] };
      return me.organizations[0]?.name;
    };
    expect(await nameFor(mia)).toBe("Yekîtî");
    expect(await nameFor(other)).toBe("Acme");
  });

  it("is written down with the name before, also when two do it at once, and not when nothing changes", async () => {
    const { organizationId } = await test.people.member("owner");

    await Promise.all([
      rename(organizationId, "One"),
      rename(organizationId, "Two"),
    ]);
    const [first, second, ...more] = await renamesOf(organizationId);
    await rename(organizationId, String(second?.[1]));

    expect(more).toEqual([]);
    expect(first?.[0]).toBe("Acme");
    expect(second?.[0]).toBe(first?.[1]);
    expect(await renamesOf(organizationId)).toHaveLength(2);
  });

  it("needs a name of 1 to 120 characters, and an organization", async () => {
    const { organizationId } = owner;

    for (const name of ["   ", "a".repeat(121), undefined, null])
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      expect((await rename(organizationId, name)).status).toBe(400);
    expect(codeOf(await rename(randomUUID(), "x"))).toBe(
      "ORGANIZATION_NOT_FOUND",
    );
  });
});

describe("the organizations of all customers", () => {
  it("are found by a part of the name or slug, with % as a letter", async () => {
    const [row] = (await list(`search=${owner.organizationId}`)).items;

    expect(row?.id).toBe(owner.organizationId);
    expect((await list("search=%25")).items).toEqual([]);
  });

  it("come in pages that don't overlap", async () => {
    await Promise.all([1, 2, 3].map(async () => test.people.organization()));

    const first = await list("limit=2");
    const second = await list(`limit=2&cursor=${first.nextCursor ?? ""}`);

    const ids = [...first.items, ...second.items].map(({ id }) => id);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
  });

  it.each(["cursor=abc", "limit=101", "limit=0", "members=true"])(
    "refuse %s",
    async (query) => {
      await admin.get(`${ORGANIZATIONS}?${query}`).expect(400);
    },
  );
});

describe("an organization that isn't there", () => {
  it("is answered with 404 everywhere, and nothing is written", async () => {
    const id = randomUUID();
    const reason = "x";

    const answers = [
      await admin.get(`${ORGANIZATIONS}/${id}`),
      await admin.post(`${ORGANIZATIONS}/${id}/suspend`, { reason }),
      await admin.post(`${ORGANIZATIONS}/${id}/unsuspend`),
    ];

    expect(answers.map(codeOf)).toEqual(
      answers.map(() => "ORGANIZATION_NOT_FOUND"),
    );
    expect(await entriesAbout(id)).toEqual([]);
  });

  it("isn't suspended without a reason", async () => {
    const address = `${ORGANIZATIONS}/${owner.organizationId}/suspend`;

    for (const reason of ["   ", "a".repeat(1001), undefined])
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      await admin.post(address, { reason }).expect(400);
    await owner.get("/v1/audit-log-entries").expect(200);
  });
});

it("switches the protection of the rows off for nobody", async () => {
  const roles = await ask<{ rolbypassrls: boolean; rolsuper: boolean }>(
    "select rolbypassrls, rolsuper from pg_roles where rolname = 'peyam_app'",
  );

  expect(roles).toEqual([{ rolbypassrls: false, rolsuper: false }]);
});
