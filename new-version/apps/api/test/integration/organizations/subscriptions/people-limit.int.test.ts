import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { ask } from "../../../support/operations/console.js";
import {
  outcomeOf,
  sisterOrganization,
} from "../../../support/organizations/members.js";
import {
  agree,
  customerOf,
  LONG_AGO_MS,
} from "../../../support/organizations/subscriptions.js";
import { type Member, PASSWORD } from "../../../support/people.js";
import { links, newAddress } from "../../../support/sign-up.js";

const INVITATIONS = "/v1/organization-invitations";

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => test.app.close());

let owner: Member;
beforeEach(async () => {
  owner = await test.people.member("owner");
});

const add = async (who: Member, email = newAddress()) =>
  who.post("/v1/members", {
    name: "Dilan",
    email,
    role: "MEMBER",
    temporaryPassword: PASSWORD,
  });
const invited = async (email: string) => {
  await owner.post(INVITATIONS, { email, role: "MEMBER" }).expect(201);
  const [link = ""] = await links(test, email, 1);
  return link.split("/").at(-1) ?? "";
};
const signUp = async (token: string) =>
  test.stranger({}).post(`${INVITATIONS}/sign-up`, {
    token,
    name: "Dilan",
    password: PASSWORD,
  });
/** Everybody in all organizations of the customer. */
const peopleOf = async (organizationId: string) => {
  const [row] = await ask<{ count: number }>(
    `select count(distinct m.user_id)::int as count from members m join organizations o on o.id = m.organization_id
     where o.customer_id = $1`,
    [await customerOf(organizationId)],
  );
  return row?.count;
};
const FULL = "403 PLAN_LIMIT_REACHED";

describe("the people of a customer", () => {
  it("are as many as the plan allows, and the refusal says how many", async () => {
    await agree(owner.organizationId, { members: 2 });

    expect((await add(owner)).status).toBe(201);
    const refused = await add(owner);

    expect(outcomeOf(refused)).toBe(FULL);
    expect(refused.body).toMatchObject({
      planLimit: { name: "MEMBERS", value: 2 },
    });
  });

  it("never become more when many are added at the same moment, whichever way", async () => {
    const tokens = [await invited(newAddress()), await invited(newAddress())];
    const person = await test.people.person();
    const own = await invited(person.email);
    await agree(owner.organizationId, { members: 4 });

    const answers = await Promise.all([
      ...[1, 2, 3, 4].map(async () => add(owner)),
      ...tokens.map(async (token) => signUp(token)),
      person.post(`${INVITATIONS}/accept`, { token: own }),
    ]);

    const outcomes = answers.map(outcomeOf);
    expect(outcomes.filter((outcome) => outcome === FULL)).toHaveLength(4);
    expect(outcomes.filter((outcome) => /^20\d$/.test(outcome))).toHaveLength(
      3,
    );
    expect(await peopleOf(owner.organizationId)).toBe(4);
  });

  it("leave no account behind when there was no room", async () => {
    await agree(owner.organizationId, { members: 1 });
    const email = newAddress();

    expect(outcomeOf(await add(owner, email))).toBe(FULL);

    expect(await ask("select 1 from users where email = $1", [email])).toEqual(
      [],
    );
  });

  it("count once for all organizations of a customer together", async () => {
    const sister = await sisterOrganization(owner.organizationId, owner.id);
    const there = await test.people.join(
      await test.people.person(),
      sister,
      "admin",
    );
    await agree(owner.organizationId, { members: 3 });

    const answers = await Promise.all([
      add(owner),
      add(there),
      add(owner),
      add(there),
    ]);

    expect(answers.map(outcomeOf).toSorted()).toEqual([
      "201",
      FULL,
      FULL,
      FULL,
    ]);
    // Somebody who is counted already may join the other organization too.
    const token = await invited(there.email);
    expect((await there.post(`${INVITATIONS}/accept`, { token })).status).toBe(
      200,
    );
  });

  it("stay when the limit is lowered: only nobody new comes", async () => {
    const member = await test.people.member("member", owner);

    await agree(owner.organizationId, { members: 1 });

    await member.get("/v1/organization-settings").expect(200);
    expect(await peopleOf(owner.organizationId)).toBe(2);
  });

  it("don't become more when the plan has ended, also not by a link that was sent before", async () => {
    const token = await invited(newAddress());
    await agree(owner.organizationId, { endsInMs: LONG_AGO_MS });

    expect(outcomeOf(await signUp(token))).toBe("403 SUBSCRIPTION_ENDED");
    expect(outcomeOf(await add(owner))).toBe("403 SUBSCRIPTION_ENDED");
  });
});
