import { Redis } from "ioredis";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import type { Person } from "../../../support/people.js";

const OVERVIEW = "/v1/operations/overview";

let test: TestApp;
let admin: Person;
beforeAll(async () => {
  test = await startApp();
  admin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());

interface Numbers {
  organizations: number;
  users: number;
  redis: string;
  queues: { name: string; failed: number }[];
}

const read = async () =>
  (await admin.get(OVERVIEW).expect(200)).body as Numbers;

it("counts the platform, with the queues", async () => {
  const before = await read();
  await test.people.member("owner");
  const after = await read();

  expect(after.redis).toBe("UP");
  expect(after.organizations).toBeGreaterThan(before.organizations);
  expect(after.users).toBe(before.users + 1);
  expect(after.queues.length).toBeGreaterThan(0);
  expect(Object.keys(after.queues[0] ?? {}).toSorted()).toEqual([
    "active",
    "delayed",
    "failed",
    "name",
    "waiting",
  ]);
});

it("says that Redis is away, and still counts the rest", async () => {
  const lost = vi
    .spyOn(Redis.prototype, "scan")
    .mockRejectedValue(new Error("Redis is away"));

  const answer = await read();
  lost.mockRestore();

  expect(answer).toMatchObject({ redis: "DOWN", queues: [] });
  expect(answer.users).toBeGreaterThan(0);
  expect((await read()).redis).toBe("UP");
});
