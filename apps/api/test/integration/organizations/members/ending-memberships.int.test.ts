import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MemberLeft } from "@/contexts/organizations/index.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { asOwner } from "../../../support/databases.js";
import { entriesBy } from "../../../support/operations/console.js";
import { suspended } from "../../../support/organizations/deletions.js";
import {
  outcomeOf,
  profileOf,
  withHandle,
} from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";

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
  await withHandle(owner.organizationId, member.id, "shero");
});

const remove = async (who: Member, whom: Member) =>
  who.delete(`/v1/members/${whom.id}`);
const leave = async (who: Member, organizationId = who.organizationId) =>
  who.post(`/v1/organizations/${organizationId}/leave`);
/** Who left, as the other areas hear it. */
const leftIn = async (organizationId: string) => {
  const rows = await asOwner<{ payload: { values: MemberLeft } }>(
    organizationId,
    "select payload from outbox where organization_id = $1 and subject = $2",
    [organizationId, MemberLeft.name],
  );
  return rows.map(({ payload }) => payload.values.userId);
};

describe("removing somebody", () => {
  it("lets them in nowhere at the very next request, and keeps nothing of them", async () => {
    await member.get("/v1/me/member-profile").expect(200);

    expect((await remove(admin, member)).status).toBe(204);

    expect(outcomeOf(await member.get("/v1/me/member-profile"))).toBe(
      "403 NO_ORGANIZATION",
    );
    expect(await profileOf(owner.organizationId, member.id)).toBeUndefined();
    expect(await leftIn(owner.organizationId)).toEqual([member.id]);
    expect((await entriesBy(admin.id)).at(-1)).toMatchObject({
      action: "member.removed",
      after: { userId: member.id, role: "MEMBER" },
    });
    expect(outcomeOf(await remove(admin, member))).toBe("404 MEMBER_NOT_FOUND");
  });

  it("is refused for an owner to an admin, for oneself, and to a member", async () => {
    expect(outcomeOf(await remove(admin, owner))).toBe("403 FORBIDDEN");
    expect(outcomeOf(await remove(owner, owner))).toBe("422 MEMBER_IS_SELF");
    expect(outcomeOf(await remove(member, admin))).toBe("403 FORBIDDEN");

    await owner.get("/v1/members").expect(200);
  });

  it("is possible for one owner with another", async () => {
    const second = await test.people.member("owner", owner);

    expect((await remove(owner, second)).status).toBe(204);
  });
});

describe("leaving", () => {
  it("is for everybody, and has the same effects", async () => {
    expect((await leave(member)).status).toBe(204);

    expect(outcomeOf(await member.get("/v1/me/member-profile"))).toBe(
      "403 NO_ORGANIZATION",
    );
    expect(await profileOf(owner.organizationId, member.id)).toBeUndefined();
    expect(await leftIn(owner.organizationId)).toEqual([member.id]);
    expect((await entriesBy(member.id)).at(-1)).toMatchObject({
      action: "member.left",
    });
  });

  it("is refused for the only owner, until somebody else is one", async () => {
    expect(outcomeOf(await leave(owner))).toBe("409 ORGANIZATION_LAST_OWNER");
    await owner.patch(`/v1/members/${admin.id}`, { role: "OWNER" }).expect(200);

    expect((await leave(owner)).status).toBe(204);
  });

  it("is possible while the organization is suspended, and only for the active one", async () => {
    const other = await test.people.member("owner");
    expect(outcomeOf(await leave(member, other.organizationId))).toBe(
      "404 ORGANIZATION_NOT_FOUND",
    );
    await suspended(test, owner.organizationId);

    expect((await leave(member)).status).toBe(204);
  });
});
