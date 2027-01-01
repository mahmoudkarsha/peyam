import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { connect, type LiveClient } from "../../support/live/live-client.js";
import { type LiveApp, startLiveApp } from "../../support/live/live-app.js";
import { type Member, PASSWORD } from "../../support/people.js";
import { links, newAddress } from "../../support/sign-up.js";

/* Owners and admins hear that their lists of members and invitations changed. Nobody else does, and nothing is in it but which list. */

const INVITATIONS = "/v1/organization-invitations";
const NEWS = "MANAGED_LIST_CHANGED";
const MEMBERS = { list: "MEMBERS" };
const INVITED = { list: "INVITATIONS" };

let test: LiveApp;
beforeAll(async () => {
  test = await startLiveApp();
});
afterAll(async () => test.app.close());

let owner: Member;
let admin: Member;
let tom: Member;
let managers: LiveClient[];
let others: LiveClient[];
beforeEach(async () => {
  owner = await test.people.member("owner");
  admin = await test.people.member("admin", owner);
  tom = await test.people.member("member", owner);
  const elsewhere = await test.people.member("owner");
  managers = [
    await connect(test.address, owner),
    await connect(test.address, admin),
  ];
  others = [
    await connect(test.address, tom),
    await connect(test.address, elsewhere),
  ];
});

/** Waits until every manager has heard this, and then forgets it. */
async function hear(...expected: object[]): Promise<void> {
  for (const client of managers) {
    // oxlint-disable-next-line no-await-in-loop -- one after the other
    const got = await client.hears(NEWS, expected.length);
    expect(got.map((body) => JSON.stringify(body)).sort()).toEqual(
      expected.map((body) => JSON.stringify(body)).sort(),
    );
    client.got.length = 0;
  }
}

function nobodyElseHeard(): void {
  for (const client of others) expect(client.of(NEWS)).toEqual([]);
  for (const client of [...managers, ...others]) client.leave();
}

it("says so when an invitation is made, sent again, revoked and accepted", async () => {
  const email = newAddress();
  const made = await owner
    .post(INVITATIONS, { email, role: "MEMBER" })
    .expect(201);
  const { id } = made.body as { id: string };
  await hear(INVITED);

  await owner.post(`${INVITATIONS}/${id}/renew`).expect(200);
  await hear(INVITED);

  await admin.post(`${INVITATIONS}/${id}/revoke`).expect(204);
  await hear(INVITED);

  const address = newAddress();
  await owner.post(INVITATIONS, { email: address, role: "MEMBER" }).expect(201);
  await hear(INVITED);
  const token = (await links(test, address, 1)).at(-1)?.split("/").at(-1);
  await test
    .stranger({})
    .post(`${INVITATIONS}/sign-up`, {
      token,
      name: "Dilan",
      password: PASSWORD,
    })
    .expect(200);
  await hear(INVITED, MEMBERS);
  nobodyElseHeard();
});

it("says so when somebody gets another role, is removed, or leaves", async () => {
  const [zoe, ali] = [
    await test.people.member("member", owner),
    await test.people.member("member", owner),
  ];

  await owner.patch(`/v1/members/${zoe.id}`, { role: "ADMIN" }).expect(200);
  await hear(MEMBERS);
  await owner.patch(`/v1/members/${zoe.id}`, { role: "MEMBER" }).expect(200);
  await hear(MEMBERS);
  await owner.delete(`/v1/members/${zoe.id}`).expect(204);
  await hear(MEMBERS);
  await ali.post(`/v1/organizations/${owner.organizationId}/leave`).expect(204);
  await hear(MEMBERS);
  nobodyElseHeard();
});
