import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { codeOf, entriesBy } from "../../../support/operations/console.js";
import type { Person } from "../../../support/people.js";
import { Browser, newAddress } from "../../../support/sign-up.js";

const SETTINGS = "/v1/operations/platform-settings";
const ALL_ON = { loginEnabled: true, registrationEnabled: true };

let test: TestApp;
let admin: Person;
beforeAll(async () => {
  test = await startApp();
  admin = await test.people.superAdmin();
});
// The other test files of this worker use the same database.
afterAll(async () => {
  await admin.patch(SETTINGS, ALL_ON).expect(200);
  await test.app.close();
});

describe("the switches for everybody", () => {
  it("refuse the next request of people, and never of super admins", async () => {
    const owner = await test.people.member("owner");
    await owner.get("/v1/audit-log-entries").expect(200);

    const answer = await admin
      .patch(SETTINGS, { loginEnabled: false })
      .expect(200);

    expect(answer.body).toMatchObject({ ...ALL_ON, loginEnabled: false });
    expect(codeOf(await owner.get("/v1/audit-log-entries"))).toBe(
      "LOGIN_DISABLED",
    );
    await admin.get(SETTINGS).expect(200);
    await admin.patch(SETTINGS, { loginEnabled: true }).expect(200);
    await owner.get("/v1/audit-log-entries").expect(200);
  });

  it("refuse new accounts", async () => {
    await admin.patch(SETTINGS, { registrationEnabled: false }).expect(200);
    const signUp = await new Browser(test).signUp(
      newAddress(),
      "a-long-enough-password",
    );
    await admin.patch(SETTINGS, ALL_ON).expect(200);

    expect(codeOf(signUp)).toBe("REGISTRATION_DISABLED");
  });

  it("are written down with who changed them, before and after", async () => {
    await admin.patch(SETTINGS, { registrationEnabled: false }).expect(200);
    // Nothing to change, so no entry.
    await admin.patch(SETTINGS, { registrationEnabled: false }).expect(200);

    const found = await admin.get(SETTINGS).expect(200);

    expect(found.body).toMatchObject({
      registrationEnabled: false,
      updatedAt: expect.stringMatching(/^\d{4}-/) as string,
    });
    await admin.patch(SETTINGS, { registrationEnabled: true }).expect(200);
    const written = await entriesBy(admin.id);
    expect(written.slice(-2)).toMatchObject([
      {
        action: "platform-settings.updated",
        before: { registrationEnabled: true },
        after: { registrationEnabled: false },
      },
      {
        before: { registrationEnabled: false },
        after: { registrationEnabled: true },
      },
    ]);
  });

  it.each([
    {},
    { loginEnabled: null },
    { loginEnabled: "no" },
    { apiEnabled: false },
    { id: 2 },
  ])("refuse %o", async (body) => {
    await admin.patch(SETTINGS, body).expect(400);
  });
});
