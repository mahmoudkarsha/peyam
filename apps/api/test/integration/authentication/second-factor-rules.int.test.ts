import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Reauthentication } from "@/shared/authentication/reauthentication.js";
import { startApp, type TestApp } from "../../support/app.js";
import { PASSWORD, type Person } from "../../support/people.js";
import { addSecondFactor, logInWithBoth } from "../../support/second-factor.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => test.app.close());

const FACTOR = "/api/auth/two-factor";
const CHANGES = ["get-totp-uri", "generate-backup-codes"] as const;

const withFactor = async (person: Person) => {
  const code = await addSecondFactor(person);
  const requests = await logInWithBoth(test, person, code);
  return [{ ...person, ...requests }, code] as const;
};

/** Not from the session, which ends with the change. */
const isOn = async ({ id }: Pick<Person, "id">) =>
  test.app.get(Reauthentication).hasFactor(id);

describe("the second factor of a super admin", () => {
  it.each(CHANGES)(
    "isn't given away for the password alone: %s",
    async (change) => {
      const [admin] = await withFactor(await test.people.person("super-admin"));

      const without = await admin.post(`${FACTOR}/${change}`, {
        password: PASSWORD,
      });
      const wrong = await admin.post(`${FACTOR}/${change}`, {
        password: PASSWORD,
        code: "wrong-code1",
      });

      expect([without.status, wrong.status]).toEqual([403, 403]);
      expect(without.body).toMatchObject({ code: "SECOND_FACTOR_NEEDED" });
      expect(wrong.body).toMatchObject({ code: "CONFIRMATION_FAILED" });
      expect(JSON.stringify([without.body, wrong.body])).not.toMatch(
        /otpauth|backupCodes/,
      );
      expect(await isOn(admin)).toBe(true);
    },
  );

  it("can't be replaced by switching on another one", async () => {
    const [admin, code] = await withFactor(
      await test.people.person("super-admin"),
    );

    const again = await admin.post(`${FACTOR}/enable`, { password: PASSWORD });

    expect(again.status).toBe(400);
    expect(JSON.stringify(again.body)).not.toContain("otpauth");
    await logInWithBoth(test, admin, code);
  });

  it("is changed with a code of the phone, or a backup code that works once, and never switched off", async () => {
    const [admin, code] = await withFactor(
      await test.people.person("super-admin"),
    );

    const made = await admin
      .post(`${FACTOR}/generate-backup-codes`, {
        password: PASSWORD,
        code: code(),
      })
      .expect(200);
    const [first] = (made.body as { backupCodes: string[] }).backupCodes;
    await admin
      .post(`${FACTOR}/get-totp-uri`, { password: PASSWORD, code: first })
      .expect(200);
    const again = await admin.post(`${FACTOR}/get-totp-uri`, {
      password: PASSWORD,
      code: first,
    });
    expect(again.status).toBe(403);
    const off = await admin.post(`${FACTOR}/disable`, {
      password: PASSWORD,
      code: code(),
    });

    expect(off.body).toMatchObject({ code: "SECOND_STEP_REQUIRED" });
    expect(await isOn(admin)).toBe(true);
  });

  it("can be tried only a few times", async () => {
    const [admin] = await withFactor(await test.people.person("super-admin"));
    const guess = async () =>
      admin.post(`${FACTOR}/get-totp-uri`, {
        password: PASSWORD,
        code: "wrong-code1",
      });

    for (let i = 0; i < 5; i += 1) await guess();
    const answer = await guess();

    expect(answer.status).toBe(429);
  });
});

it("tells nobody who is logged in whether a code is right", async () => {
  const [person, code] = await withFactor(await test.people.person());

  const answers = [
    await person.post(`${FACTOR}/verify-totp`, { code: code() }),
    await person.post(`${FACTOR}/verify-totp`, { code: "000000" }),
    await person.post(`${FACTOR}/verify-backup-code`, { code: "wrong-code1" }),
  ];

  expect(answers.map(({ status }) => status)).toEqual([403, 403, 403]);
});

it("lets everybody else change theirs with the password, as before", async () => {
  const [person] = await withFactor(await test.people.person());

  await person.post(`${FACTOR}/disable`, { password: PASSWORD }).expect(200);

  expect(await isOn(person)).toBe(false);
});
