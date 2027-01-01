import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../support/app.js";
import {
  ask,
  entriesBy,
  expectNowhere,
} from "../../support/operations/console.js";
import { outcomeOf, withHandle } from "../../support/organizations/members.js";
import type { Member } from "../../support/people.js";
import { Browser, newAddress } from "../../support/sign-up.js";

const TEMPORARY = "a-temporary-password-42";

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ receives: false });
});
afterAll(async () => test.app.close());

let owner: Member;
let admin: Member;
beforeEach(async () => {
  owner = await test.people.member("owner");
  admin = await test.people.member("admin", owner);
});

const person = (more: object = {}) => ({
  name: "Dilan",
  email: newAddress(),
  role: "MEMBER",
  temporaryPassword: TEMPORARY,
  ...more,
});
const add = async (who: Member, body: object) => who.post("/v1/members", body);
const accountsWith = async (email: string) =>
  ask("select id from users where email = $1", [email]);

describe("adding somebody with a temporary password", () => {
  it("makes the account and the membership, and tells the password nobody", async () => {
    const body = person({ handle: "dilan", createsGroups: true });

    const answer = await add(admin, body);

    const { userId } = answer.body as { userId: string };
    expect(answer.status).toBe(201);
    expect(answer.get("Location")).toBe(`/v1/members/${userId}`);
    const seen = await owner.get(`/v1/members/${userId}`).expect(200);
    expect(answer.body).toEqual(seen.body);
    expect(seen.body).toMatchObject({
      email: body.email,
      handle: "dilan",
      role: "MEMBER",
      createsGroups: true,
    });
    const entries = await entriesBy(admin.id);
    expect(entries.at(-1)).toMatchObject({
      action: "member.added",
      organization_id: owner.organizationId,
      after: { userId, role: "MEMBER" },
    });
    expectNowhere(TEMPORARY, answer.body, entries, test.emails.sent);
    expectNowhere(body.email, entries);
  });

  it("lets them do nothing before they chose a password of their own", async () => {
    const body = person();
    await add(admin, body);
    const browser = new Browser(test);
    await browser.signIn(body.email, TEMPORARY);
    const me = async () => outcomeOf(await browser.send().get("/v1/me"));
    expect(await me()).toBe("403 PASSWORD_CHANGE_REQUIRED");

    const changed = await browser.send().post("/api/auth/change-password", {
      currentPassword: TEMPORARY,
      newPassword: "a-password-of-my-own-42",
      revokeOtherSessions: true,
    });
    browser.keep(changed);

    expect(await me()).toBe("200");
  });

  it("is for owners and admins, and only owners add owners", async () => {
    const member = await test.people.member("member", owner);
    const body = person({ role: "OWNER" });

    expect(outcomeOf(await add(member, person()))).toBe("403 FORBIDDEN");
    expect(outcomeOf(await add(admin, body))).toBe("403 FORBIDDEN");
    expect(await accountsWith(body.email)).toEqual([]);

    expect((await add(owner, body)).status).toBe(201);
  });

  it("is refused for whoever has an account, is here already or belongs to another customer", async () => {
    const somebody = await test.people.person();
    const other = await test.people.member("member");

    const answers = [
      await add(owner, person({ email: somebody.email })),
      await add(owner, person({ email: admin.email })),
      await add(owner, person({ email: other.email.toUpperCase() })),
    ];

    expect(answers.map(outcomeOf)).toEqual([
      "409 ACCOUNT_EXISTS",
      "409 MEMBER_EXISTS",
      "409 ACCOUNT_IN_OTHER_CUSTOMER",
    ]);
  });

  it("doesn't tell for many addresses whether they have an account, in whatever way somebody asks", async () => {
    const other = await test.people.member("member");
    const ways = [
      async () => add(admin, person({ email: other.email })),
      async () =>
        admin.post("/v1/organization-invitations", {
          email: other.email,
          role: "MEMBER",
        }),
    ];
    const answers: string[] = [];
    for (let time = 0; time < 10; time += 1)
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      answers.push(outcomeOf((await ways[time % 2]?.()) as never));
    expect(new Set(answers)).toEqual(
      new Set(["409 ACCOUNT_IN_OTHER_CUSTOMER"]),
    );

    // Also an address without an account: otherwise the refusal would be the answer.
    const [known, unknown, invited] = [
      await ways[0]?.(),
      await add(admin, person()),
      await ways[1]?.(),
    ];

    expect(
      [known, unknown, invited].map((one) => outcomeOf(one as never)),
    ).toEqual(Array(3).fill("429 RATE_LIMITED"));
    expect(Number(unknown.get("Retry-After"))).toBeGreaterThan(60);
    // A colleague goes on, and the organization has a limit of its own.
    expect(outcomeOf(await add(owner, person()))).toBe("201");
    for (let time = 0; time < 10; time += 1)
      // oxlint-disable-next-line no-await-in-loop
      await add(owner, person({ email: other.email }));
    const third = await test.people.member("admin", owner);
    expect(outcomeOf(await add(third, person()))).toBe("429 RATE_LIMITED");
  });

  it("makes no account when the handle is taken", async () => {
    await withHandle(owner.organizationId, admin.id, "Dilan");
    const body = person({ handle: "dilan" });

    expect(outcomeOf(await add(owner, body))).toBe("409 MEMBER_HANDLE_TAKEN");

    expect(await accountsWith(body.email)).toEqual([]);
  });

  it("gives an address to one of two customers that add it at the same moment", async () => {
    const other = await test.people.member("owner");
    const body = person();

    const answers = await Promise.all([add(owner, body), add(other, body)]);

    const outcomes = answers.map(outcomeOf);
    expect(outcomes.filter((outcome) => outcome === "201")).toHaveLength(1);
    expect(
      outcomes.filter((outcome) => outcome.startsWith("409")),
    ).toHaveLength(1);
    const memberships = await ask(
      "select m.id from members m join users u on u.id = m.user_id where u.email = $1",
      [body.email],
    );
    expect(memberships).toHaveLength(1);
  });

  it("adds one with a repeated key, and refuses the key for somebody else", async () => {
    const body = person();
    const again = async (what: object) =>
      owner.post("/v1/members", what).set("Idempotency-Key", "one");

    const [first, second] = [await again(body), await again(body)];

    expect(second.body).toEqual(first.body);
    expect(outcomeOf(await again(person()))).toBe("409 IDEMPOTENCY_KEY_REUSED");
  });

  it.each([
    { temporaryPassword: "short" },
    { name: " " },
    { email: "nobody" },
    { role: "BOSS" },
    { handle: "a b" },
  ])("is refused with %j", async (wrong) => {
    expect(outcomeOf(await add(owner, person(wrong)))).toBe(
      "400 VALIDATION_FAILED",
    );
  });
});
