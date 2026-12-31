import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { OperatorLimits } from "@/shared/operator-settings/operator-limits.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { LIMITS, removeSettings } from "../../../support/operations/admin.js";
import {
  ask,
  codeOf,
  entriesBy,
  whileChanged,
} from "../../../support/operations/console.js";
import type { Person } from "../../../support/people.js";

let test: TestApp;
let admin: Person;
beforeAll(async () => {
  test = await startApp();
  await removeSettings(test);
  admin = await test.people.superAdmin();
});
afterEach(async () => removeSettings(test));
afterAll(async () => test.app.close());

const change = async (body: object) => admin.patch(LIMITS, body);

describe("the limits", () => {
  it("have their defaults without a change", async () => {
    const answer = await admin.get(LIMITS).expect(200);

    expect(answer.body).toEqual({
      addressRequestsPerMinute: {
        value: 600,
        defaultValue: 600,
        minimum: 100,
        maximum: 100_000,
        changed: false,
      },
    });
  });

  it("change what is sent and go back to the default with null", async () => {
    const changed = await change({ addressRequestsPerMinute: 700 });
    const back = await change({ addressRequestsPerMinute: null });

    expect(changed.body).toMatchObject({
      addressRequestsPerMinute: {
        value: 700,
        defaultValue: 600,
        changed: true,
      },
    });
    expect(back.body).toMatchObject({
      addressRequestsPerMinute: { value: 600, changed: false },
    });
  });

  it("count for the next request of an address, and for no other address", async () => {
    await change({ addressRequestsPerMinute: 100 });
    const from = (address: string) =>
      test.stranger({ "X-Forwarded-For": address });
    const statusesOf = async (address: string, times: number) =>
      Promise.all(
        Array.from(
          { length: times },
          async () => (await from(address).get("/v1/registration")).status,
        ),
      );

    const answers = await statusesOf("203.0.113.77", 101);

    expect(answers.filter((status) => status === 429)).toHaveLength(1);
    const refused = await from("203.0.113.77").get("/v1/registration");
    expect(codeOf(refused)).toBe("RATE_LIMITED");
    expect(Number(refused.get("Retry-After"))).toBeGreaterThan(0);
    expect(await statusesOf("203.0.113.78", 1)).toEqual([200]);
  });

  it("count in every process within seconds", async () => {
    const other = await startApp({ receives: false });
    try {
      await change({ addressRequestsPerMinute: 107 });

      expect(test.app.get(OperatorLimits).of("addressRequestsPerMinute")).toBe(
        107,
      );
      const there = other.app.get(OperatorLimits);
      await vi.waitFor(
        () => {
          expect(there.of("addressRequestsPerMinute")).toBe(107);
        },
        { timeout: 5000, interval: 100 },
      );
    } finally {
      await other.app.close();
    }
  });

  it.each([
    [{}],
    [{ addressRequestsPerMinute: 99 }],
    [{ addressRequestsPerMinute: 100_001 }],
    [{ addressRequestsPerMinute: 150.5 }],
    [{ addressRequestsPerMinute: "500" }],
    [{ somethingElse: 1 }],
  ])("refuse %j", async (body) => {
    const answer = await change(body);

    expect(answer.status).toBe(400);
    expect(await ask("select * from platform_limits")).toEqual([]);
  });

  it("are in the audit log with who, before and after, and only when they changed", async () => {
    const count = (await entriesBy(admin.id)).length;
    await change({ addressRequestsPerMinute: 500 });
    await change({ addressRequestsPerMinute: 500 });
    await change({ addressRequestsPerMinute: null });

    const [set, reset, ...others] = (await entriesBy(admin.id)).slice(count);
    expect(set).toMatchObject({
      action: "platform-limits.updated",
      organization_id: null,
      before: { addressRequestsPerMinute: 600 },
      after: { addressRequestsPerMinute: 500, backToDefault: [] },
    });
    expect(reset).toMatchObject({
      before: { addressRequestsPerMinute: 500 },
      after: {
        addressRequestsPerMinute: 600,
        backToDefault: ["addressRequestsPerMinute"],
      },
    });
    expect(others).toEqual([]);
  });

  it("tell the second of two who change them at the same moment", async () => {
    await whileChanged("limits", async () => {
      const answer = await change({ addressRequestsPerMinute: 500 });

      expect(answer.status).toBe(409);
      expect(codeOf(answer)).toBe("CONCURRENT_CHANGE");
    });
    expect(await ask("select * from platform_limits")).toEqual([]);
  });
});
