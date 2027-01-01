import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { TestApp } from "../../support/app.js";
import {
  askAsOperator,
  freshDatabase,
  rowCounts,
  settingsFor,
  startSeed,
} from "../../support/seed/seed-database.js";
import { codeNow } from "../../support/second-factor.js";
import { Browser } from "../../support/sign-up.js";

const DATABASE = "peyam_seed";
const LONG = 120_000;
/** What a developer types into their authenticator app, as the README says it. */
const EXAMPLE_SECOND_STEP_BASE32 = "NRXWGYLMFVXW43DZFVSXQYLNOBWGKLLTMVRXEZLU";

const switches = async () =>
  askAsOperator(DATABASE, async (client) => {
    const { rows } = await client.query<{ registration_enabled: boolean }>(
      "select registration_enabled from platform_settings",
    );
    return rows;
  });

let inNewInstallation: object[];
let first: { code: number | null; output: string };
let second: { code: number | null; output: string };
let afterFirst: Record<string, number>;
let afterSecond: Record<string, number>;
beforeAll(async () => {
  await freshDatabase(DATABASE);
  inNewInstallation = await switches();
  first = await startSeed(DATABASE).ended;
  afterFirst = await rowCounts(DATABASE);
  second = await startSeed(DATABASE).ended;
  afterSecond = await rowCounts(DATABASE);
}, LONG);

it("keeps the sign-up of a new installation closed, until a super admin opens it", () => {
  expect(inNewInstallation).toEqual([{ registration_enabled: false }]);
});

describe("the seed", () => {
  it("fills an empty database and ends by itself", () => {
    expect(first.code, first.output).toBe(0);
    expect(afterFirst).toMatchObject({
      "public.customers": 1,
      "public.organizations": 1,
      "public.members": 3,
      "public.users": 4,
      "public.two_factors": 1,
      "organizations.subscriptions": 1,
    });
  });

  it("changes nothing the second time", () => {
    expect(second.code, second.output).toBe(0);
    expect(afterSecond).toEqual(afterFirst);
  });

  it("refuses a database that isn't on this computer", async () => {
    const refused = await startSeed(DATABASE, {
      DATABASE_URL: "postgresql://app:secret@db.example.test:5432/peyam",
    }).ended;

    expect(refused.code).not.toBe(0);
    expect(refused.output).toContain("DATABASE_URL isn't an address");
    expect(refused.output).not.toContain("secret");
  }, 60_000);
});

describe("the people of the example", () => {
  let test: TestApp;
  beforeAll(async () => {
    for (const [name, value] of Object.entries(settingsFor(DATABASE)))
      vi.stubEnv(name, value);
    // The app reads its settings as it is imported, so this comes after them.
    const { startApp } = await import("../../support/app.js");
    test = await startApp({ receives: false });
  }, LONG);
  afterAll(async () => test.app.close());

  it.each([
    ["owner", "/v1/audit-log-entries", 200],
    ["admin", "/v1/audit-log-entries", 200],
    ["member", "/v1/audit-log-entries", 403],
    ["super-admin", "/v1/operations/customers", 200],
  ])(
    "log in, and may do what their role may: %s",
    async (who, path, status) => {
      const browser = new Browser(test);
      const answer = await browser.signIn(
        `${who}@example.test`,
        "local-only-password",
      );
      expect(answer.status, JSON.stringify(answer.body)).toBe(200);
      if (who === "super-admin")
        browser.keep(
          await browser
            .send()
            .post("/api/auth/two-factor/verify-totp", {
              code: codeNow(EXAMPLE_SECOND_STEP_BASE32),
            })
            .expect(200),
        );
      const me = await browser.send().get("/v1/me").expect(200);
      const { organizations } = me.body as { organizations: { id: string }[] };
      const organizationId = organizations[0]?.id;
      if (organizationId !== undefined)
        await browser
          .send()
          .post("/api/auth/organization/set-active", { organizationId })
          .expect(200);

      await browser.send().get(path).expect(status);
    },
  );
});
