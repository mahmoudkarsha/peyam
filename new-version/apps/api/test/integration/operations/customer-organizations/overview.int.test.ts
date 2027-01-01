import { Redis } from "ioredis";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { ConnectionRegister } from "@/shared/live/connections/connection-register.js";
import { direct, writeAll } from "../../../support/chat/chat.js";
import { asOwner } from "../../../support/databases.js";
import { connect } from "../../../support/live/live-client.js";
import { type LiveApp, startLiveApp } from "../../../support/live/live-app.js";
import type { Person } from "../../../support/people.js";

const OVERVIEW = "/v1/operations/overview";

let test: LiveApp;
let admin: Person;
beforeAll(async () => {
  test = await startLiveApp();
  admin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());

interface Numbers {
  organizations: number;
  users: number;
  onlineUsers?: number;
  messageCountLastDay: number;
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

it("adds up who is online and what was written in a day, over all organizations, and says nothing of one", async () => {
  const before = await read();
  const mia = await test.people.member("owner");
  const tom = await test.people.member("member", mia);
  const other = await test.people.member("owner");
  const friend = await test.people.member("member", other);
  const { id } = await direct(mia, tom);
  const [old] = await writeAll(mia, id, ["one", "two", "three"]);
  await asOwner(
    mia.organizationId,
    "update chat.messages set created_at = now() - interval '25 hours' where id = $1",
    [old?.id],
  );
  await writeAll(other, (await direct(other, friend)).id, ["four"]);
  const device = await connect(test.address, tom);

  const after = await read();
  device.leave();

  expect(after.messageCountLastDay - before.messageCountLastDay).toBe(3);
  expect((after.onlineUsers ?? 0) - (before.onlineUsers ?? 0)).toBe(1);
  expect(Object.keys(after).toSorted()).toEqual([
    "messageCountLastDay",
    "onlineUsers",
    "organizations",
    "queues",
    "redis",
    "users",
  ]);
});

it("says that Redis is away, and still counts the rest", async () => {
  const lost = vi
    .spyOn(Redis.prototype, "scan")
    .mockRejectedValue(new Error("Redis is away"));
  const unknown = vi
    .spyOn(test.app.get(ConnectionRegister), "countOnline")
    .mockRejectedValue(new Error("Redis is away"));

  const answer = await read();
  lost.mockRestore();
  unknown.mockRestore();

  expect(answer).toMatchObject({ redis: "DOWN", queues: [] });
  expect(answer).not.toHaveProperty("onlineUsers");
  expect(answer.users).toBeGreaterThan(0);
  expect((await read()).redis).toBe("UP");
});
