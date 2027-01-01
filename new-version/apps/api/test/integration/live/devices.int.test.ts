import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { ConnectionRegister } from "@/shared/live/connections/connection-register.js";
import { LiveSender } from "@/shared/live/live-sender.js";
import {
  connect,
  type LiveClient,
  SOON,
} from "../../support/live/live-client.js";
import { type LiveApp, startLiveApp } from "../../support/live/live-app.js";
import { secondDeviceOf } from "../../support/live/second-device.js";
import type { Member } from "../../support/people.js";

/* One person with a browser that has two tabs, and with a phone. */

let test: LiveApp;
let live: LiveSender;
let mia: Member;
let tab: LiveClient;
let otherTab: LiveClient;
let phone: LiveClient;
beforeAll(async () => {
  test = await startLiveApp();
  live = test.app.get(LiveSender);
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  mia = await test.people.member("member");
  tab = await connect(test.address, mia);
  otherTab = await connect(test.address, mia);
  phone = await connect(test.address, await secondDeviceOf(test, mia));
  return () => {
    for (const client of [tab, otherTab, phone]) client.leave();
  };
});

const idOf = ({ socket }: LiveClient) => socket.id ?? "";
/** Who of them got the message, when everything before it has arrived. */
async function whoHeard(send: () => Promise<void>): Promise<string[]> {
  await send();
  await live.toPeople(mia.organizationId, [mia.id], { type: "END", body: {} });
  const clients = { tab, otherTab, phone };
  await Promise.all(
    Object.values(clients).map(async (one) => one.hears("END")),
  );
  return Object.entries(clients)
    .filter(([, client]) => client.of("NEWS").length > 0)
    .map(([name]) => name);
}
const news = { type: "NEWS", body: {} };

it("one connection can be told something alone", async () => {
  const heard = await whoHeard(async () =>
    live.toConnection(mia.organizationId, idOf(phone), news),
  );

  expect(heard).toEqual(["phone"]);
});

it("a connection is only found in its own organization", async () => {
  const other = await test.people.member("owner");

  const heard = await whoHeard(async () =>
    live.toConnection(other.organizationId, idOf(phone), news),
  );

  expect(heard).toEqual([]);
});

it("the connection that did it can be left out", async () => {
  const heard = await whoHeard(async () =>
    live.toPeople(mia.organizationId, [mia.id], news, {
      exceptConnectionId: idOf(tab),
    }),
  );

  expect(heard).toEqual(["otherTab", "phone"]);
});

it("the device that did it over HTTP can be left out, with all its tabs", async () => {
  const answer = await mia.get("/api/auth/get-session").expect(200);
  const { session } = answer.body as { session: { id: string } };

  const heard = await whoHeard(async () =>
    live.toPeople(mia.organizationId, [mia.id], news, {
      exceptSessionId: session.id,
    }),
  );

  expect(heard).toEqual(["phone"]);
});

it("the register knows whether one connection is open, and only for its person", async () => {
  const register = test.app.get(ConnectionRegister);
  const { id: userId, organizationId } = mia;
  const isOpen = async (person = userId) =>
    register.isOpen({ id: idOf(phone), organizationId, userId: person });
  const phoneWas = idOf(phone);
  expect(await isOpen()).toBe(true);
  expect(await isOpen(crypto.randomUUID())).toBe(false);

  phone.leave();

  await vi.waitFor(async () => {
    const open = register.isOpen({ id: phoneWas, organizationId, userId });
    expect(await open).toBe(false);
  }, SOON);
});
