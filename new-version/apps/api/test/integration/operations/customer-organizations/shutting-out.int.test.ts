import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { codeOf, entriesAbout } from "../../../support/operations/console.js";
import { type Member, PASSWORD, type Person } from "../../../support/people.js";
import { WEB } from "../../../support/requests.js";

const USERS = "/v1/operations/users";
/** Something that only a member with the right role gets. */
const WORK = "/v1/audit-log-entries";

let test: TestApp;
let admin: Person;
beforeAll(async () => {
  test = await startApp();
  admin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());

const statusesOf = async (...who: Member[]) =>
  Promise.all(who.map(async (member) => (await member.get(WORK)).status));
const logIn = async ({ email }: Person) =>
  test
    .stranger({ Origin: WEB })
    .post("/api/auth/sign-in/email", { email, password: PASSWORD });

describe("a suspended organization", () => {
  let owner: Member;
  let colleague: Member;
  let address: string;
  beforeAll(async () => {
    owner = await test.people.member("owner");
    colleague = await test.people.member("admin", owner);
    address = `/v1/operations/organizations/${owner.organizationId}`;
    expect(await statusesOf(owner, colleague)).toEqual([200, 200]);
    const answer = await admin
      .post(`${address}/suspend`, { reason: "Not paid" })
      .expect(200);
    expect(answer.body).toMatchObject({
      organizationId: owner.organizationId,
      suspendedReason: "Not paid",
    });
  });

  it("refuses the very next request of all its members, and of nobody else", async () => {
    const other = await test.people.member("owner");

    const answers = [await owner.get(WORK), await colleague.get(WORK)];

    expect(answers.map(codeOf)).toEqual([
      "ORGANIZATION_SUSPENDED",
      "ORGANIZATION_SUSPENDED",
    ]);
    expect(await statusesOf(other)).toEqual([200]);
  });

  it("isn't lifted by its owner", async () => {
    await owner.post(`${address}/unsuspend`).expect(403);
  });

  it("is suspended once, also when it is asked for again", async () => {
    const again = await admin
      .post(`${address}/suspend`, { reason: "Not paid" })
      .expect(200);

    expect(again.body).toMatchObject({ suspendedReason: "Not paid" });
    expect(await statusesOf(owner)).toEqual([403]);
  });

  it("works again when it is lifted, and both are in the audit log", async () => {
    // Twice at the same moment, as an impatient person does it.
    const lift = async () => admin.post(`${address}/unsuspend`).expect(200);
    const [one] = await Promise.all([lift(), lift()]);

    expect(one.body).toEqual({ organizationId: owner.organizationId });
    expect(await statusesOf(owner, colleague)).toEqual([200, 200]);
    const written = await entriesAbout(owner.organizationId);
    const measures = written.filter(({ action }) => action.includes("suspend"));
    expect(measures[0]).toMatchObject({
      action: "organization.suspended",
      actor_id: admin.id,
      in_console: true,
    });
    expect(measures.at(-1)).toMatchObject({
      action: "organization.unsuspended",
      actor_id: admin.id,
    });
  });
});

describe("somebody who is banned", () => {
  it("is out at the very next request, without their colleague, until it is lifted", async () => {
    const owner = await test.people.member("owner");
    const colleague = await test.people.member("admin", owner);

    await admin
      .post(`${USERS}/${colleague.id}/ban`, { reason: "Abuse" })
      .expect(200);

    expect(await statusesOf(colleague, owner)).toEqual([401, 200]);
    await admin.post(`${USERS}/${colleague.id}/unban`).expect(200);
    expect((await logIn(colleague)).status).toBe(200);
    // The sessions of before stay ended.
    expect(await statusesOf(colleague)).toEqual([401]);
  });
});

describe("somebody who is signed out", () => {
  it("is out on every device, and can log in again", async () => {
    const owner = await test.people.member("owner");
    const phone = await logIn(owner);
    const token = phone.get("set-auth-token") ?? "";
    const onPhone = test.stranger({ Authorization: `Bearer ${token}` });
    await onPhone.get("/v1/me").expect(200);

    await admin.post(`${USERS}/${owner.id}/sign-out`).expect(204);

    await owner.get("/v1/me").expect(401);
    await onPhone.get("/v1/me").expect(401);
    expect((await logIn(owner)).status).toBe(200);
    expect(await entriesAbout(owner.id)).toMatchObject([
      { action: "user.signed-out", actor_id: admin.id, in_console: true },
    ]);
  });

  it("is somebody who exists", async () => {
    const answer = await admin.post(
      `${USERS}/0192f4a1-0000-7000-8000-000000000001/sign-out`,
    );

    expect(answer.status).toBe(404);
    expect(codeOf(answer)).toBe("PLATFORM_USER_NOT_FOUND");
  });
});
