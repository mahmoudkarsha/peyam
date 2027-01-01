import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { entriesBy } from "../../../support/operations/console.js";
import {
  outcomeOf,
  profileOf,
  withHandle,
} from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";
import { whileHeld } from "../../../support/while-held.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ receives: false });
});
afterAll(async () => test.app.close());

let owner: Member;
let admin: Member;
let member: Member;
beforeEach(async () => {
  owner = await test.people.member("owner");
  admin = await test.people.member("admin", owner);
  member = await test.people.member("member", owner);
});

const change = async (who: Member, whom: Member, body: object) =>
  who.patch(`/v1/members/${whom.id}`, body);
const roleOf = async (who: Member) =>
  (
    (await owner.get(`/v1/members/${who.id}`).expect(200)).body as {
      role: string;
    }
  ).role;

describe("the handle and the right to make groups", () => {
  it("are changed by an admin, and are in the audit log without the handle", async () => {
    const answer = await change(admin, member, {
      handle: "Şêro.1",
      createsGroups: true,
    });

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({
      handle: "Şêro.1",
      createsGroups: true,
      role: "MEMBER",
    });
    const [entry] = await entriesBy(admin.id);
    expect(entry).toMatchObject({
      action: "member.changed",
      organization_id: owner.organizationId,
      after: { userId: member.id, fields: ["handle", "createsGroups"] },
    });
    expect(JSON.stringify(entry)).not.toContain("Şêro");
  });

  it("can't be one that a colleague has, whatever the case", async () => {
    await withHandle(owner.organizationId, admin.id, "Şêro");

    const answer = await change(owner, member, { handle: " şêRO " });

    expect(outcomeOf(answer)).toBe("409 MEMBER_HANDLE_TAKEN");
    expect((await change(owner, admin, { handle: "ŞÊRO" })).body).toMatchObject(
      { handle: "ŞÊRO" },
    );
  });

  it("goes to one of two people who are given it at the same moment", async () => {
    const answers = await Promise.all([
      change(owner, member, { handle: "one" }),
      change(owner, admin, { handle: "ONE" }),
    ]);

    expect(answers.map(outcomeOf).toSorted()).toEqual([
      "200",
      "409 MEMBER_HANDLE_TAKEN",
    ]);
  });

  it.each([{}, { handle: "a" }, { handle: "a b" }, { role: "BOSS" }, { x: 1 }])(
    "isn't changed by %j",
    async (body) => {
      expect(outcomeOf(await change(owner, member, body))).toBe(
        "400 VALIDATION_FAILED",
      );
    },
  );
});

describe("a role", () => {
  it("is given by owners and admins, but only owners make an owner", async () => {
    expect((await change(admin, member, { role: "ADMIN" })).status).toBe(200);
    expect(outcomeOf(await change(admin, member, { role: "OWNER" }))).toBe(
      "403 FORBIDDEN",
    );
    expect((await change(owner, member, { role: "OWNER" })).status).toBe(200);

    expect(await roleOf(member)).toBe("OWNER");
    const entries = await entriesBy(owner.id);
    expect(entries.at(-1)).toMatchObject({
      action: "member.role-changed",
      before: { role: "ADMIN" },
      after: { role: "OWNER", userId: member.id },
    });
  });

  it("of an owner isn't changed by an admin, and nothing else of them either", async () => {
    for (const body of [{ role: "MEMBER" }, { handle: "boss" }])
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      expect(outcomeOf(await change(admin, owner, body))).toBe("403 FORBIDDEN");

    expect(await roleOf(owner)).toBe("OWNER");
    expect(await profileOf(owner.organizationId, owner.id)).toBeUndefined();
  });

  it("of the last owner stays", async () => {
    expect(outcomeOf(await change(owner, owner, { role: "ADMIN" }))).toBe(
      "409 ORGANIZATION_LAST_OWNER",
    );
  });

  it("stays with one of two owners who take it from each other at the same moment", async () => {
    await change(owner, member, { role: "OWNER" });
    const answers: string[] = [];
    const demote = (who: Member, whom: Member) => async () => {
      answers.push(outcomeOf(await change(who, whom, { role: "MEMBER" })));
    };

    await whileHeld(
      {
        organizationId: owner.organizationId,
        table: "public.organizations",
        id: owner.organizationId,
      },
      [demote(owner, member), demote(member, owner)],
    );

    expect(answers.toSorted()).toEqual(["200", "403 FORBIDDEN"]);
  });

  it("counts at the next request, and ends the invitations of who can't invite any more", async () => {
    await admin
      .post("/v1/organization-invitations", {
        email: `${member.id}-friend@example.test`,
        role: "MEMBER",
      })
      .expect(201);

    await change(owner, admin, { role: "MEMBER" });

    expect(outcomeOf(await admin.get("/v1/members"))).toBe("403 FORBIDDEN");
    const open = await owner.get("/v1/organization-invitations").expect(200);
    expect(open.body).toEqual({ items: [] });
  });
});

it("changes and shows nobody of another organization", async () => {
  const other = await test.people.member("owner");
  await withHandle(owner.organizationId, member.id, "shero");

  const answers = [
    await other.get(`/v1/members/${member.id}`),
    await change(other, member, { handle: "stolen", role: "ADMIN" }),
    await other.delete(`/v1/members/${member.id}`),
    await other.delete(`/v1/members/${member.id}/sessions`),
  ];

  expect(answers.map(outcomeOf)).toEqual(
    answers.map(() => "404 MEMBER_NOT_FOUND"),
  );
  expect(await profileOf(owner.organizationId, member.id)).toMatchObject({
    handle: "shero",
  });
  await member.get("/v1/organization-settings").expect(200);
});
