import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import {
  ask,
  codeOf,
  entriesAboutCustomer,
} from "../../../support/operations/console.js";
import {
  type CustomerAnswer,
  CUSTOMERS,
  customerWithOwner,
  makeCustomer,
  newCustomer,
  TEMPORARY,
} from "../../../support/operations/customers.js";
import { PASSWORD, type Person } from "../../../support/people.js";
import { Browser, links } from "../../../support/sign-up.js";

let test: TestApp;
let admin: Person;
beforeAll(async () => {
  test = await startApp();
  admin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());

const statusOf = async (id: string) =>
  ((await admin.get(`${CUSTOMERS}/${id}`)).body as CustomerAnswer).owner.status;
const invite = async (id: string) =>
  admin.post(`${CUSTOMERS}/${id}/send-invitation`);
/** Chooses a password with the link of an email. */
const use = async (browser: Browser, link = "") =>
  browser.choosePassword(new URL(link), PASSWORD);

describe("an owner with a link", () => {
  it("chooses a password, logs in and works in the organization", async () => {
    const body = newCustomer();
    const { id, organizations } = await makeCustomer(admin, body);
    const browser = new Browser(test);
    expect((await browser.signIn(body.ownerEmail, PASSWORD)).status).toBe(401);

    const [link] = await links(test, body.ownerEmail, 1);
    expect((await use(browser, link)).status).toBe(200);
    expect(await statusOf(id)).toBe("INVITED");
    expect((await browser.signIn(body.ownerEmail, PASSWORD)).status).toBe(200);

    expect(await statusOf(id)).toBe("ACTIVE");
    const organizationId = organizations[0]?.id ?? "";
    await browser
      .send()
      .post("/api/auth/organization/set-active", { organizationId })
      .expect(200);
    const me = await browser.send().get("/v1/me");
    expect(me.body).toMatchObject({
      organizations: [{ id: organizationId, role: "OWNER" }],
      activeOrganizationId: organizationId,
    });
  });

  it("has proven the address with it, so nobody vouches for it any more", async () => {
    const body = newCustomer();
    const { owner } = await makeCustomer(admin, body);
    const vouched = async () =>
      ask("select 1 from authentication.vouched_accounts where user_id = $1", [
        owner.userId,
      ]);
    expect(await vouched()).toHaveLength(1);

    const [link] = await links(test, body.ownerEmail, 1);
    await use(new Browser(test), link);

    expect(await vouched()).toEqual([]);
  });

  it("can use it once", async () => {
    const body = newCustomer();
    await makeCustomer(admin, body);
    const [link] = await links(test, body.ownerEmail, 1);

    expect((await use(new Browser(test), link)).status).toBe(200);
    expect((await use(new Browser(test), link)).status).toBe(400);
  });

  it("gets a new one, which ends the one before", async () => {
    const body = newCustomer();
    const { id } = await makeCustomer(admin, body);
    const [first] = await links(test, body.ownerEmail, 1);

    expect((await invite(id)).status).toBe(204);

    const [, second] = await links(test, body.ownerEmail, 2);
    expect((await use(new Browser(test), first)).status).toBe(400);
    expect((await use(new Browser(test), second)).status).toBe(200);
    expect(await entriesAboutCustomer(id)).toMatchObject([
      { action: "customer.created" },
      { action: "customer.invitation-sent", actor_id: admin.id, after: {} },
    ]);
  });
});

describe("an owner with a temporary password", () => {
  it("gets in with it, and first has to replace it", async () => {
    const body = newCustomer({
      access: "PASSWORD",
      temporaryPassword: TEMPORARY,
    });
    const { id } = await makeCustomer(admin, body);
    const browser = new Browser(test);

    expect((await browser.signIn(body.ownerEmail, TEMPORARY)).status).toBe(200);

    const refused = await browser.send().get("/v1/me");
    expect(codeOf(refused)).toBe("PASSWORD_CHANGE_REQUIRED");
    expect(await statusOf(id)).toBe("PASSWORD_CHANGE_REQUIRED");
  });

  it("is active after it, and gets no link that would let somebody else in", async () => {
    const { customer } = await customerWithOwner(test, admin);

    expect(await statusOf(customer.id)).toBe("ACTIVE");
    const answer = await invite(customer.id);

    expect(answer.status).toBe(409);
    expect(codeOf(answer)).toBe("CUSTOMER_OWNER_ACTIVE");
  });
});
