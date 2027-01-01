import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { StandingReader } from "@/contexts/organizations/features/organization-standing/application/standing-reader.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { ask, entriesAbout } from "../../../support/operations/console.js";
import { suspended } from "../../../support/organizations/deletions.js";
import {
  outcomeOf,
  profileOf,
  sisterOrganization,
} from "../../../support/organizations/members.js";
import { type Member, PASSWORD, type Person } from "../../../support/people.js";
import { Browser, links, newAddress } from "../../../support/sign-up.js";
import { whileHeld } from "../../../support/while-held.js";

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

/** Invites an address, and returns the secret of the link, the newest one when there are several. */
const invited = async (email: string, by = owner, role = "MEMBER") => {
  const before = test.emails.sent.filter(({ to }) => to === email).length;
  const answer = await by.post(INVITATIONS, { email, role }).expect(201);
  const found = await links(test, email, before + 1);
  return {
    id: (answer.body as { id: string }).id,
    token: found.at(-1)?.split("/").at(-1) ?? "",
  };
};
const accept = async (who: Person, token: string) =>
  who.post(`${INVITATIONS}/accept`, { token });
const signUp = async (token: string, more: object = {}) =>
  test.stranger({}).post(`${INVITATIONS}/sign-up`, {
    token,
    name: "Dilan",
    password: PASSWORD,
    ...more,
  });
const customersOf = async (email: string) =>
  ask(
    `select distinct o.customer_id from members m join organizations o on o.id = m.organization_id
     join users u on u.id = m.user_id where u.email = $1`,
    [email],
  );

describe("somebody without an account", () => {
  it("makes one with the link, once, and works in the organization", async () => {
    const email = newAddress();
    const { id, token } = await invited(email, owner, "ADMIN");

    const answer = await signUp(token, { locale: "ku" });

    expect(answer.body).toEqual({ id: owner.organizationId, name: "Acme" });
    expect(outcomeOf(await signUp(token))).toBe(
      "409 ORGANIZATION_INVITATION_NOT_PENDING",
    );
    const browser = new Browser(test);
    expect((await browser.signIn(email, PASSWORD)).status).toBe(200);
    const { organizationId } = owner;
    await browser
      .send()
      .post("/api/auth/organization/set-active", { organizationId })
      .expect(200);
    const own = await browser.send().get("/v1/me/member-profile").expect(200);
    expect(own.body).toMatchObject({
      name: "Dilan",
      role: "ADMIN",
      handle: email.slice(0, 24),
    });
    expect((await entriesAbout(id)).at(-1)).toMatchObject({
      action: "invitation.accepted",
      organization_id: organizationId,
    });
  });

  it("may while sign-up is closed for everybody, but not when it is for this customer", async () => {
    const { token } = await invited(newAddress());
    const set = async (isOn: boolean) =>
      ask(
        `update customers set registration_enabled = $2
         where id = (select customer_id from organizations where id = $1)`,
        [owner.organizationId, isOn],
      );
    await set(false);
    expect(outcomeOf(await signUp(token))).toBe("403 REGISTRATION_DISABLED");
    await set(true);

    expect((await signUp(token)).status).toBe(200);
  });

  it("is refused a short password, and a link that nobody sent", async () => {
    const { token } = await invited(newAddress());

    expect(outcomeOf(await signUp(token, { password: "short" }))).toBe(
      "400 VALIDATION_FAILED",
    );
    expect(outcomeOf(await signUp("a".repeat(43)))).toBe(
      "404 ORGANIZATION_INVITATION_NOT_FOUND",
    );
  });
});

describe("somebody with an account", () => {
  it("logs in and accepts, and can't make a second account", async () => {
    const person = await test.people.person();
    const { token } = await invited(person.email);
    const seen = await test
      .stranger({})
      .post(`${INVITATIONS}/inspect`, { token })
      .expect(200);
    expect(seen.body).toMatchObject({
      organizationName: "Acme",
      invitedByName: "Mia Test",
      accountExists: true,
    });
    expect(outcomeOf(await signUp(token))).toBe("409 ACCOUNT_EXISTS");

    expect((await accept(person, token)).status).toBe(200);

    expect(await profileOf(owner.organizationId, person.id)).toMatchObject({
      handle: person.email.slice(0, 24),
    });
    expect(outcomeOf(await accept(person, token))).toBe(
      "409 ORGANIZATION_INVITATION_NOT_PENDING",
    );
  });

  it("can't take the invitation of somebody else, or one that is over", async () => {
    const [person, other] = [
      await test.people.person(),
      await test.people.person(),
    ];
    const { id, token } = await invited(person.email);
    expect(outcomeOf(await accept(other, token))).toBe(
      "403 ORGANIZATION_INVITATION_FOR_OTHER_ADDRESS",
    );
    await ask("update invitations set expires_at = now() where id = $1", [id]);

    expect(outcomeOf(await accept(person, token))).toBe(
      "409 ORGANIZATION_INVITATION_NOT_PENDING",
    );
  });

  it("joins a second organization of the same customer, and none that is suspended", async () => {
    const member = await test.people.member("member", owner);
    const sister = await sisterOrganization(owner.organizationId, owner.id);
    await owner
      .post("/api/auth/organization/set-active", { organizationId: sister })
      .expect(200);
    const { token } = await invited(member.email);
    await suspended(test, sister);
    expect(outcomeOf(await accept(member, token))).toBe(
      "403 ORGANIZATION_SUSPENDED",
    );
    await ask(
      "delete from organizations.organization_standings where organization_id = $1",
      [sister],
    );
    await test.app.get(StandingReader).forget(sister);

    expect((await accept(member, token)).status).toBe(200);
  });

  it("sees both organizations of the customer then, and goes from one to the other and back", async () => {
    const member = await test.people.member("member", owner);
    const home = owner.organizationId;
    const sister = await sisterOrganization(home, owner.id);
    const goTo = async (who: Member, organizationId: string) =>
      who
        .post("/api/auth/organization/set-active", { organizationId })
        .expect(200);
    const me = async () =>
      (await member.get("/v1/me").expect(200)).body as {
        organizations: { id: string; name: string; role: string }[];
        activeOrganizationId: string;
      };
    await goTo(owner, sister);
    const { token } = await invited(member.email, owner, "ADMIN");
    expect((await accept(member, token)).status).toBe(200);

    const { organizations } = await me();
    expect(organizations).toHaveLength(2);
    expect(organizations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: home, name: "Acme", role: "MEMBER" }),
        expect.objectContaining({ id: sister, name: "Sister", role: "ADMIN" }),
      ]),
    );
    // Only an admin reads the audit log: the role goes with the organization.
    for (const [organizationId, status] of [
      [sister, 200],
      [home, 403],
      [sister, 200],
    ] as const) {
      await goTo(member, organizationId);
      expect((await me()).activeOrganizationId).toBe(organizationId);
      await member.get("/v1/audit-log-entries").expect(status);
    }
  });
});

describe("one address belongs to one customer", () => {
  it("also when it joined another one after it was invited", async () => {
    const other = await test.people.member("owner");
    const person = await test.people.person();
    const first = await invited(person.email);
    const second = await invited(person.email, other);
    expect((await accept(person, first.token)).status).toBe(200);

    expect(outcomeOf(await accept(person, second.token))).toBe(
      "409 ACCOUNT_IN_OTHER_CUSTOMER",
    );
    expect(
      outcomeOf(await other.post(`${INVITATIONS}/${second.id}/renew`)),
    ).toBe("409 ACCOUNT_IN_OTHER_CUSTOMER");
  });

  it("also when it accepts two at the same moment", async () => {
    const other = await test.people.member("owner");
    const person = await test.people.person();
    const tokens = [
      (await invited(person.email)).token,
      (await invited(person.email, other)).token,
    ];
    const answers: string[] = [];

    // Both have to read this row, so both have looked at their invitation before the first one goes on.
    await whileHeld(
      { organizationId: owner.organizationId, table: "users", id: person.id },
      tokens.map((token) => async () => {
        answers.push(outcomeOf(await accept(person, token)));
      }),
    );

    expect(answers.toSorted()).toEqual([
      "200",
      "409 ACCOUNT_IN_OTHER_CUSTOMER",
    ]);
    expect(await customersOf(person.email)).toHaveLength(1);
  });

  it("also when it makes an organization of its own and accepts at the same moment", async () => {
    const person = await test.people.person();
    const { token } = await invited(person.email);

    const answers = await Promise.all([
      accept(person, token),
      person.post("/v1/organizations", {
        name: "Own",
        slug: `own-${person.id}`,
      }),
    ]);

    const outcomes = answers.map(outcomeOf);
    expect(outcomes.filter((outcome) => outcome.startsWith("20"))).toHaveLength(
      1,
    );
    expect(await customersOf(person.email)).toHaveLength(1);
  });

  it("until it leaves the first one", async () => {
    const member = await test.people.member("member");
    await member
      .post(`/v1/organizations/${member.organizationId}/leave`)
      .expect(204);

    const { token } = await invited(member.email);

    expect((await accept(member, token)).status).toBe(200);
  });
});
