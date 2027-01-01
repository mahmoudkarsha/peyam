import { afterAll, beforeAll, expect, it } from "vitest";
import { startApp, type TestApp } from "../../support/app.js";
import { ExampleAreaModule } from "../../support/example-area/index.js";
import { DoorToRedis } from "../../support/live/door-to-redis.js";
import {
  connect,
  knock,
  refusalOf,
  SOON,
  ticketOf,
} from "../../support/live/live-client.js";
import { QUICK } from "../../support/live/live-app.js";
import {
  type SecondCopy,
  startSecondCopy,
} from "../../support/live/second-copy.js";
import type { Member } from "../../support/people.js";

/* The app of this process only makes the people. The one that loses its Redis is the other one. */

let test: TestApp;
let door: DoorToRedis;
let copy: SecondCopy;
let mia: Member;
beforeAll(async () => {
  test = await startApp({
    imports: [ExampleAreaModule],
    receives: false,
  });
  mia = await test.people.member("owner");
  door = await DoorToRedis.start();
  copy = await startSecondCopy(QUICK, { MEMORY_STORE_URL: door.url });
}, 120_000);
afterAll(async () => {
  await copy.kill();
  door.stop();
  await test.app.close();
});

const statusOf = async (path: string) =>
  (await fetch(`${copy.address}${path}`)).status;

it("goes on without Redis, says so, and comes back by itself", async () => {
  const answer = await mia.post("/v1/notes", { title: "Bread" }).expect(201);
  const { id: noteId } = answer.body as { id: string };
  const client = await connect(copy.address, mia);
  const ticket = await ticketOf(mia);
  expect(await statusOf("/health/ready")).toBe(200);

  door.shut();

  await expect.poll(async () => statusOf("/health/ready"), SOON).toBe(503);
  expect(await statusOf("/health/live")).toBe(200);
  expect(await refusalOf(knock(copy.address, ticket))).toMatchObject({
    code: "OVERLOADED",
    status: 503,
  });
  // Nobody gets what this tells the others.
  await client.send("NOTE_READING_SEND", { noteId });
  expect(client.socket.connected).toBe(true);

  door.reopen();

  await expect.poll(async () => statusOf("/health/ready"), SOON).toBe(200);
  // So its clients connect again, and ask for what they missed.
  expect(await client.ended()).toEqual({ reason: "SERVER_STOPPING" });
  (await connect(copy.address, mia)).leave();
}, 60_000);
