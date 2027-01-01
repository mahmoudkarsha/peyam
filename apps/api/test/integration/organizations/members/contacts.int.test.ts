import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { asOwner } from "../../../support/databases.js";
import { ask } from "../../../support/operations/console.js";
import {
  outcomeOf,
  sisterOrganization,
} from "../../../support/organizations/members.js";
import type { Member, Person } from "../../../support/people.js";

const CONTACTS = "/v1/me/contacts";

let test: TestApp;
let mia: Member;
let tom: Member;
let zoe: Member;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  mia = await test.people.member("owner");
  tom = await test.people.member("member", mia);
  zoe = await test.people.member("admin", mia);
  await named(tom, "tom");
  await named(zoe, "Zoe");
});

const named = async (who: Person, name: string) =>
  ask("update users set name = $2 where id = $1", [who.id, name]);
const add = async (who: Member, other: Person) =>
  who.put(`${CONTACTS}/${other.id}`, {});
interface List {
  readonly items: { readonly userId: string; readonly name: string }[];
  readonly nextCursor?: string;
}
const listOf = async (who: Member, query = "") =>
  (await who.get(`${CONTACTS}${query}`).expect(200)).body as List;
const idsOf = async (who: Member) =>
  (await listOf(who)).items.map(({ userId }) => userId);
/** The rows in which somebody is, whoever they belong to. */
const rowsWith = async ({ organizationId, id }: Member) =>
  asOwner(
    organizationId,
    "select id from organizations.contacts where organization_id = $1 and (user_id = $2 or contact_user_id = $2)",
    [organizationId, id],
  );

describe("the own contacts", () => {
  it("come by name, part by part, and only to their person", async () => {
    expect((await add(mia, zoe)).status).toBe(204);
    expect((await add(mia, tom)).status).toBe(204);
    expect((await add(mia, tom)).status).toBe(204);

    const first = await listOf(mia, "?limit=1");
    const rest = await listOf(
      mia,
      `?limit=1&cursor=${encodeURIComponent(first.nextCursor ?? "")}`,
    );

    expect(first.items).toEqual([
      { userId: tom.id, name: "tom", role: "MEMBER", online: false },
    ]);
    expect(rest).toEqual({
      items: [{ userId: zoe.id, name: "Zoe", role: "ADMIN", online: false }],
    });
    expect(await idsOf(tom)).toEqual([]);
  });

  it("lose somebody when asked, also twice", async () => {
    await add(mia, tom);

    await mia.delete(`${CONTACTS}/${tom.id}`).expect(204);
    await mia.delete(`${CONTACTS}/${tom.id}`).expect(204);

    expect(await idsOf(mia)).toEqual([]);
  });

  it("aren't touched by somebody else", async () => {
    await add(mia, tom);

    await zoe.delete(`${CONTACTS}/${tom.id}`).expect(204);

    expect(await idsOf(mia)).toEqual([tom.id]);
  });

  it("take nobody of another organization", async () => {
    const stranger = await test.people.member("owner");

    expect(outcomeOf(await add(mia, stranger))).toBe("404 MEMBER_NOT_FOUND");
    expect(outcomeOf(await mia.put(`${CONTACTS}/${randomUUID()}`, {}))).toBe(
      "404 MEMBER_NOT_FOUND",
    );
  });

  it("are another list in another organization", async () => {
    await add(mia, tom);
    const sister = await sisterOrganization(mia.organizationId, mia.id);
    await mia
      .post("/api/auth/organization/set-active", { organizationId: sister })
      .expect(200);

    expect(await idsOf(mia)).toEqual([]);
  });

  it("are full at 1,000, also when two come at the same moment", async () => {
    await asOwner(
      mia.organizationId,
      `insert into organizations.contacts (id, organization_id, user_id, contact_user_id)
       select gen_random_uuid(), $1, $2, gen_random_uuid() from generate_series(1, 999)`,
      [mia.organizationId, mia.id],
    );

    const answers = await Promise.all([add(mia, tom), add(mia, zoe)]);

    expect(answers.map(outcomeOf).toSorted()).toEqual([
      "204",
      "409 CONTACTS_FULL",
    ]);
  });
});

describe("a contact ends", () => {
  it("with the membership of either of the two", async () => {
    await add(mia, tom);
    await add(tom, zoe);
    await add(mia, zoe);

    await mia.delete(`/v1/members/${tom.id}`).expect(204);

    expect(await idsOf(mia)).toEqual([zoe.id]);
    await expect.poll(async () => rowsWith(tom)).toEqual([]);
    expect(await rowsWith(zoe)).toHaveLength(1);
  });
});
